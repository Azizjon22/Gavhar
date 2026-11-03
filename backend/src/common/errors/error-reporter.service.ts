import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '@/config/app-config.service';

export interface ErrorReportContext {
  method: string;
  path: string;
  requestId?: string;
  status: number;
  userId?: string;
}

export interface ClientErrorInput {
  message: string;
  stack?: string;
  url?: string;
  userAgent?: string;
}

type Layer = 'SERVER' | 'BACKEND' | 'FRONTEND';
interface Classified {
  layer: Layer;
  emoji: string;
  source: string;
}

/** Bir xil xato qayta-qayta yuborib, chatni to'ldirmasligi uchun sovush vaqti. */
const THROTTLE_MS = 60_000;
/** Frontend xatolari uchun umumiy minimal oraliq (spamдан himoya). */
const CLIENT_FLOOR_MS = 8_000;
/** Telegram xabar chegarasi 4096 — biroz zaxira bilan kesamiz. */
const MAX_MESSAGE = 3500;

/** Endpoint boshидаги bo'lim → odam tushunadigan nom. */
const RESOURCE: Record<string, string> = {
  events: 'Bron',
  shopping: 'Bozorlik',
  finance: 'Moliya',
  warehouse: 'Ombor',
  menu: 'Menyu',
  gallery: 'Galereya',
  users: 'Foydalanuvchilar',
  clients: 'Mijozlar',
  dashboard: 'Boshqaruv paneli',
  workers: 'Xodimlar',
  halls: 'Zallar',
  roles: 'Rollar',
  auth: 'Kirish',
  telegram: 'Telegram',
  'audit-logs': 'Audit',
  'extra-options': 'Qo‘shimcha xizmatlar',
  settings: 'Sozlamalar',
};

const ACTION: Record<string, string> = {
  GET: 'ochishda',
  POST: 'saqlashda',
  PUT: 'yangilashda',
  PATCH: 'yangilashda',
  DELETE: 'o‘chirishda',
};

/**
 * Kutilmagan xatolarни ALOHIDA Telegram botга — qaysi qatlamда (server/backend/
 * frontend) ekanини va odam tushunadigan izoh bilan — yuboradi. Asosiy botдан
 * mustaqil (o'z tokeni). O'chiq bo'lsa hech narsa qilmaydi; javobni bloklamaydi.
 */
@Injectable()
export class ErrorReporterService {
  private readonly logger = new Logger(ErrorReporterService.name);
  private readonly lastSent = new Map<string, number>();
  private lastClientSend = 0;

  constructor(private readonly config: AppConfigService) {}

  /** Backend (5xx) xatosi. Fire-and-forget: throw qilmaydi, javobni kutmaydi. */
  report(exception: unknown, context: ErrorReportContext): void {
    if (!this.active()) return;
    const { name, message, stack } = this.describe(exception);
    if (this.throttled(`${context.method} ${context.path} ${name}:${message}`)) return;

    const kind = this.classify(exception, name, message);
    const text = this.formatBackend(context, kind, name, message, stack);
    void this.send(text);
  }

  /** Frontend (brauzer) xatosi — mijoz ilovasidан keladi. */
  reportClient(input: ClientErrorInput): void {
    if (!this.active()) return;
    if (this.throttled(`FRONTEND ${input.message}`)) return;
    const now = Date.now();
    if (now - this.lastClientSend < CLIENT_FLOOR_MS) return;
    this.lastClientSend = now;
    void this.send(this.formatClient(input));
  }

  private active(): boolean {
    return this.config.errorAlert.enabled && !this.config.app.isTest;
  }

  private throttled(signature: string): boolean {
    const now = Date.now();
    const previous = this.lastSent.get(signature);
    if (previous !== undefined && now - previous < THROTTLE_MS) return true;
    this.lastSent.set(signature, now);
    if (this.lastSent.size > 200) this.lastSent.clear();
    return false;
  }

  private describe(exception: unknown): { name: string; message: string; stack?: string } {
    if (exception instanceof Error) {
      return { name: exception.name, message: exception.message, stack: exception.stack };
    }
    return { name: 'UnknownError', message: String(exception) };
  }

  /** Xato qaysi qatlamданligini aniqlaydi: infratuzilma (SERVER) yoki dastur (BACKEND). */
  private classify(exception: unknown, name: string, message: string): Classified {
    const ctorName = (exception as { constructor?: { name?: string } })?.constructor?.name ?? '';
    const code = (exception as { code?: string })?.code ?? '';
    const isPrisma =
      ctorName.startsWith('PrismaClient') ||
      name.startsWith('PrismaClient') ||
      /^P\d{4}$/.test(code);
    const isRedis =
      name === 'ReplyError' || /\bredis\b/i.test(message) || /:63\d\d\b/.test(message);
    const isStorage =
      ctorName.endsWith('ServiceException') ||
      ctorName.startsWith('S3') ||
      /\bS3\b|MinIO|getSignedUrl|NoSuchBucket/i.test(message);
    const isConn = ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNRESET', 'EAI_AGAIN'].includes(
      code,
    );
    if (isPrisma) return { layer: 'SERVER', emoji: '🖥', source: 'ma’lumotlar bazasi' };
    if (isRedis) return { layer: 'SERVER', emoji: '🖥', source: 'Redis (kesh)' };
    if (isStorage) return { layer: 'SERVER', emoji: '🖥', source: 'fayl ombori' };
    if (isConn) return { layer: 'SERVER', emoji: '🖥', source: 'tashqi xizmatga ulanish' };
    return { layer: 'BACKEND', emoji: '⚙️', source: 'dastur kodi' };
  }

  /** "Bron saqlashda xatolik yuz berdi" — method + endpoint → odam tili. */
  private humanAction(method: string, path: string): string {
    const segment = path.replace(/^\/api\/v\d+\//, '').split(/[/?]/)[0] ?? '';
    const resource = RESOURCE[segment] ?? 'Server';
    const action = ACTION[method] ?? 'ishlovda';
    return `${resource} ${action} xatolik yuz berdi`;
  }

  private formatBackend(
    context: ErrorReportContext,
    kind: Classified,
    name: string,
    message: string,
    stack?: string,
  ): string {
    return this.join([
      `${kind.emoji} ${kind.layer} xatosi — ${kind.source}`,
      `Gavhar · ${this.config.app.nodeEnv}`,
      '',
      `📍 ${this.humanAction(context.method, context.path)}`,
      `🔗 ${context.method} ${context.path}`,
      `🕒 ${this.now()}`,
      context.userId ? `👤 user: ${context.userId}` : undefined,
      `🆔 ${context.requestId ?? '-'}`,
      '',
      '— Texnik —',
      `${name}: ${message}`,
      this.trimStack(stack),
    ]);
  }

  private formatClient(input: ClientErrorInput): string {
    return this.join([
      '📱 FRONTEND xatosi — brauzerda',
      `Gavhar · ${this.config.app.nodeEnv}`,
      '',
      '📍 Sahifada xatolik yuz berdi (brauzer tarafida)',
      `🔗 ${this.pageOf(input.url)} sahifasi`,
      `🕒 ${this.now()}`,
      input.userAgent ? `🖥 ${this.shortAgent(input.userAgent)}` : undefined,
      '',
      '— Texnik —',
      input.message,
      this.trimStack(input.stack),
    ]);
  }

  private join(lines: (string | undefined)[]): string {
    return lines
      .filter((line): line is string => line !== undefined && line !== '')
      .join('\n')
      .slice(0, MAX_MESSAGE);
  }

  private now(): string {
    return new Date().toLocaleString('ru-RU', { timeZone: this.config.app.timezone });
  }

  /** node_modules'siz, loyiha fayllarини ko'rsatadigan qisqa stack. */
  private trimStack(stack?: string): string {
    if (!stack) return '';
    const lines = stack.split('\n').slice(1);
    const own = lines.filter((line) => /\bat\b/.test(line) && !/node_modules/.test(line));
    return (own.length > 0 ? own : lines)
      .slice(0, 6)
      .map((line) => line.trim().replace(/\/home\/[^\s)]+\/((?:src|dist)\/)/, '$1'))
      .join('\n');
  }

  private pageOf(url?: string): string {
    if (!url) return '-';
    try {
      return new URL(url).pathname || '/';
    } catch {
      return url;
    }
  }

  private shortAgent(ua: string): string {
    const browser =
      /Edg\/[\d.]+/.exec(ua)?.[0] ??
      /Chrome\/[\d.]+/.exec(ua)?.[0] ??
      /Firefox\/[\d.]+/.exec(ua)?.[0] ??
      /Version\/[\d.]+.*Safari/.exec(ua)?.[0] ??
      'Brauzer';
    const os =
      /Android[^;)]*/.exec(ua)?.[0] ??
      /iPhone[^;)]*|iPad[^;)]*/.exec(ua)?.[0] ??
      /Windows[^;)]*/.exec(ua)?.[0] ??
      /Mac OS X[^;)]*/.exec(ua)?.[0] ??
      /Linux[^;)]*/.exec(ua)?.[0] ??
      '';
    return `${browser}${os ? ` / ${os}` : ''}`.slice(0, 80);
  }

  private async send(text: string): Promise<void> {
    const { botToken, chatId } = this.config.errorAlert;
    try {
      const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { description?: string } | null;
        this.logger.warn(`Xato xabari yuborilmadi: ${body?.description ?? response.status}`);
      }
    } catch (error) {
      this.logger.warn(`Xato xabari yuborilmadi: ${(error as Error).message}`);
    }
  }
}
