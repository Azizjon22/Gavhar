import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { EventStatus, Prisma, ShoppingListStatus, UserStatus, WarehouseUnit } from '@prisma/client';
import { Redis } from 'ioredis';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { randomToken, sha256Hex } from '@/common/crypto/token.util';
import { AppException } from '@/common/errors/app.exception';
import { SYSTEM_ROLES } from '@/common/permissions/permission-catalog';
import { AuthUser } from '@/common/types/auth-user';
import { addDays, localDate, startOfLocalDay } from '@/common/utils/app-date.util';
import { Lang, toLang } from '@/common/utils/lang.util';
import { unitLabel } from '@/common/utils/quantity.util';
import { AppConfigService } from '@/config/app-config.service';
import { PdfService } from '@/infrastructure/pdf/pdf.service';
import { PrismaService } from '@/infrastructure/prisma/prisma.service';
import { REDIS_CLIENT } from '@/infrastructure/redis/redis.constants';
import { AuditService } from '@/modules/audit/audit.service';
import {
  type EventAccounting,
  completedEventsLedger,
  eventAccounting,
} from '@/modules/dashboard/event-accounting';
import { monthlyFinancials } from '@/modules/dashboard/monthly-financials';
import { buildEventArchive } from '@/modules/events/pdf/event-archive.pdf';
import { TelegramApi } from './telegram.api';
import { BOT_TEXT, dayText, fmtQuantity, fmtSom, monthTitle } from './telegram.i18n';

interface TgMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: { language_code?: string };
  text?: string;
}

interface LinkButton {
  text: string;
  url: string;
  /** Telegram ichida Mini App bo'lib ochiladi (faqat https manzilda). */
  webApp?: boolean;
}

/** Yuborilgan xabar — ro'yxat o'zgarganda tahrirlash uchun saqlanadi. */
export interface MessageRef {
  chatId: string;
  messageId: number;
}

/** Ro'yxatda saqlanadi: super adminlarga yuborilgan e'lonlar nusxalari. */
interface ListMessages {
  submitted?: MessageRef[];
  purchased?: MessageRef[];
}

/** Bog'langan hisob: kim va qaysi buyruqlar unga ochiq. */
interface LinkedAccount {
  id: string;
  fullName: string;
  lang: Lang;
  isSuperAdmin: boolean;
  can: (permission: string) => boolean;
}

/** Xabar oluvchi: har kim o'z tilida oladi. */
interface Recipient {
  chatId: string;
  lang: Lang;
}

interface BotMessage {
  text: string;
  buttons?: LinkButton[];
}

/** Profil sahifasidagi havola qancha vaqt amal qiladi. */
const LINK_TTL_SECONDS = 15 * 60;
/** Mini App ma'lumoti shundan eski bo'lsa qabul qilinmaydi. */
const INIT_DATA_MAX_AGE_SECONDS = 24 * 60 * 60;
const linkKey = (token: string) => `telegram:link:${sha256Hex(token)}`;

const LIST_INCLUDE = {
  items: { orderBy: { sortOrder: 'asc' } },
  event: {
    select: {
      id: true,
      number: true,
      title: true,
      startAt: true,
      guestCount: true,
      client: { select: { fullName: true } },
    },
  },
} satisfies Prisma.ShoppingListInclude;
type ListRecord = Prisma.ShoppingListGetPayload<{ include: typeof LIST_INCLUDE }>;

/**
 * Telegram bot — API ichida long polling bilan ishlaydi (webhook shart emas, shuning
 * uchun lokal kompyuterda ham ishlaydi).
 *
 * - Foydalanuvchi Profil sahifasidagi bir martalik havola orqali o'z hisobini ulaydi
 *   (login Gavhar'niki: email + parol; bot faqat xabar va Mini App uchun).
 * - Bozorlik va ombor voqealari darhol tegishli odamga boradi; ro'yxat o'zgarsa,
 *   super admindagi xabar ham tahrirlanadi.
 * - TELEGRAM_REMINDER_TIMES da oshpazlarga ertangi to'yning yozilmagan bozorligi,
 *   super adminlarga ko'rilmagan ro'yxatlar eslatiladi.
 *
 * TELEGRAM_BOT_TOKEN bo'lmasa — butunlay o'chiq; bildirishnomalar hech qachon so'rovni
 * buzmaydi.
 */
@Injectable()
export class TelegramService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramService.name);
  private readonly sentSlots = new Set<string>();
  private botUsername: string | null = null;
  private abort?: AbortController;
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly audit: AuditService,
    private readonly api: TelegramApi,
    private readonly pdf: PdfService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  get enabled(): boolean {
    return this.config.telegram.token.length > 0;
  }

  private get timeZone(): string {
    return this.config.app.timezone;
  }

  private get webUrl(): string {
    return this.config.telegram.webUrl;
  }

  async onModuleInit(): Promise<void> {
    if (!this.enabled) {
      this.logger.warn("TELEGRAM_BOT_TOKEN yo'q — Telegram bot o'chiq.");
      return;
    }
    await this.loadBotName();
    // Testlarda soxta API bilan ishlanadi — haqiqiy so'rov va taymerlar yo'q.
    if (this.config.app.isTest) return;
    this.running = true;
    this.logger.log(
      `Telegram bot yoqildi (@${this.botUsername ?? '?'}). Eslatmalar: ${
        this.config.telegram.reminderTimes.join(', ') || "yo'q"
      } (${this.timeZone})`,
    );
    void this.poll();
    this.timer = setInterval(() => void this.tick(), 30_000);
    void this.syncMenuButtons();
    // Hali yozilmagan yakunlangan to'ylar yakuniy hisobi avtomatik botga yoziladi.
    void this.backfillArchive();
  }

  /**
   * Sayt manzili (TELEGRAM_WEB_URL) o'zgargan bo'lishi mumkin — masalan, yangi tunnel.
   * Ulangan har bir chatning menyu tugmasi joriy manzilga yangilanadi.
   */
  private async syncMenuButtons(): Promise<void> {
    const users = await this.prisma.user.findMany({
      where: { deletedAt: null, status: UserStatus.ACTIVE, telegramChatId: { not: null } },
      select: { telegramChatId: true },
    });
    for (const { telegramChatId } of users) {
      const linked = telegramChatId ? await this.linkedAccount(Number(telegramChatId)) : null;
      if (linked) await this.setMenuButton(Number(telegramChatId), linked);
    }
  }

  private async setMenuButton(chatId: number, linked: LinkedAccount): Promise<void> {
    const home = this.homeButton(linked);
    await this.api
      .call('setChatMenuButton', {
        chat_id: chatId,
        menu_button: home.webApp
          ? { type: 'web_app', text: home.text, web_app: { url: home.url } }
          : { type: 'commands' },
      })
      .catch(() => undefined);
  }

  onModuleDestroy(): void {
    this.running = false;
    this.abort?.abort();
    if (this.timer) clearInterval(this.timer);
  }

  private async loadBotName(): Promise<string | null> {
    if (this.botUsername) return this.botUsername;
    try {
      const me = await this.api.call<{ username?: string }>('getMe', {});
      this.botUsername = me.username ?? null;
    } catch (error) {
      this.logger.warn(`Bot ma'lumotini olib bo'lmadi: ${(error as Error).message}`);
    }
    return this.botUsername;
  }

  // ── Profil: ulash va uzish ──────────────────────────────────────────────

  async status(actor: AuthUser) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { telegramChatId: true, telegramLinkedAt: true },
    });
    return {
      enabled: this.enabled,
      botUsername: this.enabled ? await this.loadBotName() : null,
      linked: user.telegramChatId !== null,
      linkedAt: user.telegramLinkedAt,
    };
  }

  /** Bir martalik havola: `t.me/<bot>?start=<token>` — bot uni olgach hisob ulanadi. */
  async createLink(actor: AuthUser) {
    const username = this.enabled ? await this.loadBotName() : null;
    if (!username) {
      throw AppException.conflict('TELEGRAM_DISABLED', 'Telegram bot sozlanmagan');
    }
    const token = randomToken(24);
    await this.redis.set(linkKey(token), actor.id, 'EX', LINK_TTL_SECONDS);
    return {
      url: `https://t.me/${username}?start=${token}`,
      expiresAt: new Date(Date.now() + LINK_TTL_SECONDS * 1000),
    };
  }

  async unlinkUser(actor: AuthUser): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: actor.id } });
    if (!user.telegramChatId) return;
    await this.prisma.user.update({
      where: { id: actor.id },
      data: { telegramChatId: null, telegramLinkedAt: null },
    });
    await this.audit.log({ action: 'telegram.unlink', resource: 'user', resourceId: actor.id });
    await this.send(user.telegramChatId, BOT_TEXT[toLang(user.language)].unlinkedFromProfile);
  }

  /** Veb-ilovadagi til: bot xabarlari, buyruqlar va menyu tugmasi ham shu tilga o'tadi. */
  async setLanguage(actor: AuthUser, language: Lang): Promise<void> {
    const user = await this.prisma.user.update({
      where: { id: actor.id },
      data: { language },
      select: { telegramChatId: true },
    });
    if (!this.enabled || !user.telegramChatId) return;
    const chatId = Number(user.telegramChatId);
    const linked = await this.linkedAccount(chatId);
    if (linked) await this.syncChatMenu(chatId, linked);
  }

  // ── Mini App ────────────────────────────────────────────────────────────

  /**
   * Mini App initData'sini Telegram hujjatidagi usulda tekshiradi: saralangan
   * maydonlar ustidan bot tokeni kalitli ikki qavat HMAC-SHA256. Imzo to'g'ri va
   * yangi bo'lsa — Telegram foydalanuvchi id'si (shaxsiy chat id'si) qaytadi.
   */
  verifyInitData(initData: string): string | null {
    if (!this.enabled) return null;
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;
    params.delete('hash');

    const authDate = Number(params.get('auth_date') ?? 0);
    if (!authDate || Date.now() / 1000 - authDate > INIT_DATA_MAX_AGE_SECONDS) return null;

    const checkString = [...params.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');
    const secret = createHmac('sha256', 'WebAppData').update(this.config.telegram.token).digest();
    const expected = createHmac('sha256', secret).update(checkString).digest();
    if (!timingSafeEqual(expected, Buffer.from(hash, 'hex'))) return null;

    try {
      const user = JSON.parse(params.get('user') ?? '{}') as { id?: number };
      return user.id ? String(user.id) : null;
    } catch {
      return null;
    }
  }

  /** Mini App orqali kirish: imzolangan chat qaysi faol hisobga ulangan. */
  async userForInitData(initData: string) {
    const chatId = this.verifyInitData(initData);
    if (!chatId) {
      throw AppException.unauthorized(
        'TELEGRAM_AUTH_INVALID',
        "Telegram ma'lumotlari tasdiqlanmadi",
      );
    }
    const user = await this.prisma.user.findFirst({
      where: { telegramChatId: chatId, deletedAt: null, status: UserStatus.ACTIVE },
      select: { id: true, email: true },
    });
    if (!user) {
      throw AppException.unauthorized(
        'TELEGRAM_NOT_LINKED',
        'Bu Telegram hisobi tizimga ulanmagan — avval Profil sahifasidan ulang',
      );
    }
    return user;
  }

  /**
   * Foydalanuvchining bot chatiga fayl (PDF) yuboradi. Bot o'chiq yoki Telegram
   * ulanmagan bo'lsa — `false` qaytaradi (chaqiruvchi brauzer yuklashiga qaytadi).
   */
  async sendDocumentToUser(
    userId: string,
    file: { filename: string; content: Buffer; contentType?: string },
    caption?: string,
  ): Promise<boolean> {
    if (!this.enabled) return false;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { telegramChatId: true },
    });
    if (!user?.telegramChatId) return false;
    try {
      await this.api.sendDocument(user.telegramChatId, file, caption);
      return true;
    } catch (error) {
      this.logger.warn(`Fayl yuborilmadi (${user.telegramChatId}): ${(error as Error).message}`);
      return false;
    }
  }

  // ── Bot API ─────────────────────────────────────────────────────────────

  /**
   * Xabar (tugmalari bilan). Telegram localhost'ga tugmani qabul qilmaydi — unda
   * havola matn bo'lib yuboriladi, lokal sinov ham ishlayveradi.
   */
  private async deliver(
    method: 'sendMessage' | 'editMessageText',
    target: Record<string, unknown>,
    text: string,
    buttons: LinkButton[],
  ): Promise<number | null> {
    try {
      if (buttons.length > 0) {
        try {
          const sent = await this.api.call<{ message_id: number }>(method, {
            ...target,
            text,
            reply_markup: {
              inline_keyboard: buttons.map((button) => [
                button.webApp
                  ? { text: button.text, web_app: { url: button.url } }
                  : { text: button.text, url: button.url },
              ]),
            },
          });
          return sent.message_id;
        } catch (error) {
          if (/not modified/i.test((error as Error).message)) return null;
          const links = buttons.map((button) => `${button.text}: ${button.url}`).join('\n');
          const sent = await this.api.call<{ message_id: number }>(method, {
            ...target,
            text: `${text}\n\n${links}`,
            link_preview_options: { is_disabled: true },
          });
          return sent.message_id;
        }
      }
      const sent = await this.api.call<{ message_id: number }>(method, { ...target, text });
      return sent.message_id;
    } catch (error) {
      if (!/not modified/i.test((error as Error).message)) {
        this.logger.warn(
          `Xabar yuborilmadi (${String(target.chat_id)}): ${(error as Error).message}`,
        );
      }
      return null;
    }
  }

  private send(chatId: string | number, text: string, buttons: LinkButton | LinkButton[] = []) {
    return this.deliver('sendMessage', { chat_id: chatId }, text, [buttons].flat());
  }

  private async edit(refs: MessageRef[], render: (lang: Lang) => BotMessage): Promise<void> {
    if (refs.length === 0) return;
    const users = await this.prisma.user.findMany({
      where: { telegramChatId: { in: refs.map((ref) => ref.chatId) } },
      select: { telegramChatId: true, language: true },
    });
    const langs = new Map(users.map((user) => [user.telegramChatId, toLang(user.language)]));
    for (const ref of refs) {
      const { text, buttons = [] } = render(langs.get(ref.chatId) ?? 'uz');
      await this.deliver(
        'editMessageText',
        { chat_id: ref.chatId, message_id: ref.messageId },
        text,
        buttons,
      );
    }
  }

  private async poll(): Promise<void> {
    let offset = 0;
    while (this.running) {
      this.abort = new AbortController();
      try {
        const updates = await this.api.call<{ update_id: number; message?: TgMessage }[]>(
          'getUpdates',
          { offset, timeout: 25, allowed_updates: ['message'] },
          this.abort.signal,
        );
        for (const update of updates) {
          offset = update.update_id + 1;
          if (update.message?.chat.type === 'private') {
            await this.handleMessage(update.message).catch((error: Error) =>
              this.logger.error(`Xabarni qayta ishlashda xato: ${error.message}`),
            );
          }
        }
      } catch (error) {
        if (!this.running) return;
        this.logger.warn(`getUpdates: ${(error as Error).message}`);
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
  }

  // ── Suhbat ──────────────────────────────────────────────────────────────

  /** Botga kelgan bitta xabar (testlarda to'g'ridan-to'g'ri chaqiriladi). */
  async handleMessage(message: TgMessage): Promise<void> {
    const chatId = message.chat.id;
    const text = (message.text ?? '').trim();
    const [command = '', argument = ''] = text.split(/\s+/, 2);
    // Hisob ulanmagan bo'lsa, Telegram ilovasining tili ishlatiladi.
    const guestText = BOT_TEXT[toLang(message.from?.language_code)];

    if (command === '/start') {
      if (argument) {
        await this.linkByToken(chatId, argument, guestText.linkExpired);
        return;
      }
      const linked = await this.linkedAccount(chatId);
      if (linked) {
        await this.greet(chatId, linked, BOT_TEXT[linked.lang].alreadyLinked(linked.fullName));
        return;
      }
      await this.send(chatId, guestText.welcome);
      return;
    }

    const linked = await this.linkedAccount(chatId);
    if (!linked) {
      await this.send(chatId, guestText.linkFirst);
      return;
    }
    const { lang } = linked;
    const texts = BOT_TEXT[lang];

    switch (command) {
      case '/chiqish':
        await this.prisma.user.update({
          where: { id: linked.id },
          data: { telegramChatId: null, telegramLinkedAt: null },
        });
        await this.audit.log({
          action: 'telegram.unlink',
          resource: 'user',
          resourceId: linked.id,
          actor: { id: linked.id },
        });
        await this.send(chatId, texts.unlinked);
        return;
      case '/toylar':
        if (this.allowed(linked, 'toylar'))
          await this.send(chatId, await this.upcomingEventsText(lang));
        else await this.send(chatId, texts.denied);
        return;
      case '/ombor':
        if (this.allowed(linked, 'ombor')) await this.send(chatId, await this.lowStockText(lang));
        else await this.send(chatId, texts.deniedStock);
        return;
      case '/hisobot':
        if (this.allowed(linked, 'hisobot')) await this.send(chatId, await this.monthlyText(lang));
        else await this.send(chatId, texts.deniedFinance);
        return;
      case '/arxiv':
        if (this.allowed(linked, 'hisobot')) await this.sendArchive(chatId, lang);
        else await this.send(chatId, texts.deniedFinance);
        return;
      case '/tekshir':
        await this.check(chatId, linked);
        return;
      default:
        await this.send(chatId, this.commandsHint(linked));
    }
  }

  private async linkByToken(chatId: number, token: string, expiredText: string): Promise<void> {
    const userId = await this.redis.getdel(linkKey(token));
    const user = userId
      ? await this.prisma.user.findFirst({
          where: { id: userId, deletedAt: null, status: UserStatus.ACTIVE },
        })
      : null;
    if (!user) {
      await this.send(chatId, expiredText);
      return;
    }
    const id = String(chatId);
    await this.prisma.$transaction(async (tx) => {
      // Bir chat — bitta hisob: avvalgi egasidan uziladi.
      await tx.user.updateMany({
        where: { telegramChatId: id, NOT: { id: user.id } },
        data: { telegramChatId: null, telegramLinkedAt: null },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { telegramChatId: id, telegramLinkedAt: new Date() },
      });
      await this.audit.log(
        {
          action: 'telegram.link',
          resource: 'user',
          resourceId: user.id,
          actor: { id: user.id, email: user.email },
        },
        tx,
      );
    });
    const linked = await this.linkedAccount(chatId);
    if (linked) await this.greet(chatId, linked, BOT_TEXT[linked.lang].linkedNow(linked.fullName));
    // Super admin endigina ulandi — hali yozilmagan to'ylar arxivi avtomatik yoziladi.
    if (linked?.isSuperAdmin) void this.backfillArchive();
  }

  private async syncChatMenu(chatId: number, linked: LinkedAccount): Promise<void> {
    await this.api
      .call('setMyCommands', {
        commands: this.commandsFor(linked),
        scope: { type: 'chat', chat_id: chatId },
      })
      .catch(() => undefined);
    await this.setMenuButton(chatId, linked);
  }

  private async greet(chatId: number, linked: LinkedAccount, title: string): Promise<void> {
    await this.syncChatMenu(chatId, linked);
    await this.send(chatId, `${title}\n\n${this.commandsHint(linked)}`, this.homeButton(linked));
  }

  private async linkedAccount(chatId: number): Promise<LinkedAccount | null> {
    const user = await this.prisma.user.findFirst({
      where: { telegramChatId: String(chatId), deletedAt: null, status: UserStatus.ACTIVE },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!user) return null;
    const isSuperAdmin = user.role.key === SYSTEM_ROLES.SUPER_ADMIN;
    const keys = new Set(user.role.permissions.map(({ permission }) => permission.key));
    return {
      id: user.id,
      fullName: user.fullName,
      lang: toLang(user.language),
      isSuperAdmin,
      can: (permission) => isSuperAdmin || keys.has(permission),
    };
  }

  /** Oshpaz — ro'yxat yozadi, lekin xarid qilmaydi. */
  private isCook(linked: LinkedAccount): boolean {
    return (
      !linked.isSuperAdmin && linked.can('shopping:create') && !linked.can('shopping:purchase')
    );
  }

  private allowed(linked: LinkedAccount, command: 'toylar' | 'ombor' | 'hisobot'): boolean {
    if (command === 'toylar') return linked.can('events:read') || linked.can('shopping:read');
    if (command === 'ombor') return linked.can('warehouse:read');
    return linked.can('finance:read');
  }

  private commandsFor(linked: LinkedAccount) {
    const { commands } = BOT_TEXT[linked.lang];
    return [
      ...(this.allowed(linked, 'toylar')
        ? [{ command: 'toylar', description: commands.toylar }]
        : []),
      { command: 'tekshir', description: commands.tekshir },
      ...(this.allowed(linked, 'ombor') ? [{ command: 'ombor', description: commands.ombor }] : []),
      ...(this.allowed(linked, 'hisobot')
        ? [
            { command: 'hisobot', description: commands.hisobot },
            { command: 'arxiv', description: commands.arxiv },
          ]
        : []),
      { command: 'chiqish', description: commands.chiqish },
    ];
  }

  private commandsHint(linked: LinkedAccount): string {
    return this.commandsFor(linked)
      .map(({ command, description }) => `/${command} — ${description}`)
      .join('\n');
  }

  /** Oshpazga — oshpaz ilovasi, qolganlarga — bozorlik bo'limi. https bo'lsa Mini App. */
  private homeButton(linked: LinkedAccount): LinkButton {
    const cook = this.isCook(linked);
    const texts = BOT_TEXT[linked.lang];
    return this.link(cook ? '/kitchen' : '/shopping', cook ? texts.cookApp : texts.shoppingSection);
  }

  private link(path: string, text: string): LinkButton {
    if (this.webUrl.startsWith('https://')) {
      return { text, url: `${this.webUrl}/tg?next=${encodeURIComponent(path)}`, webApp: true };
    }
    return { text, url: `${this.webUrl}${path}` };
  }

  // ── Kimga yuboriladi ────────────────────────────────────────────────────

  private async chats(where: Prisma.UserWhereInput): Promise<Recipient[]> {
    const users = await this.prisma.user.findMany({
      where: {
        ...where,
        deletedAt: null,
        status: UserStatus.ACTIVE,
        telegramChatId: { not: null },
      },
      select: { telegramChatId: true, language: true },
    });
    return users.flatMap((user) =>
      user.telegramChatId ? [{ chatId: user.telegramChatId, lang: toLang(user.language) }] : [],
    );
  }

  private async recipient(chatId: string): Promise<Recipient> {
    const user = await this.prisma.user.findFirst({
      where: { telegramChatId: chatId },
      select: { language: true },
    });
    return { chatId, lang: toLang(user?.language) };
  }

  private superAdminChats() {
    return this.chats({ role: { key: SYSTEM_ROLES.SUPER_ADMIN } });
  }

  private withPermission(key: string): Prisma.RoleWhereInput {
    return { permissions: { some: { permission: { key } } } };
  }

  private purchaserChats() {
    return this.chats({
      role: { key: { not: SYSTEM_ROLES.SUPER_ADMIN }, ...this.withPermission('shopping:purchase') },
    });
  }

  private cookChats() {
    return this.chats({
      role: {
        key: { not: SYSTEM_ROLES.SUPER_ADMIN },
        AND: [
          this.withPermission('shopping:create'),
          { permissions: { none: { permission: { key: 'shopping:purchase' } } } },
        ],
      },
    });
  }

  private async toChats(chats: Recipient[], render: (lang: Lang) => BotMessage) {
    const refs: MessageRef[] = [];
    for (const { chatId, lang } of chats) {
      const { text, buttons = [] } = render(lang);
      const messageId = await this.send(chatId, text, buttons);
      if (messageId) refs.push({ chatId, messageId });
    }
    return refs;
  }

  // ── Eslatmalar ──────────────────────────────────────────────────────────

  private clock(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: this.timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date);
    return parts;
  }

  private dayLabel(instant: Date, lang: Lang): string {
    const [, month = '1', day = '1'] = localDate(instant, this.timeZone).split('-');
    return dayText(lang, Number(month), Number(day));
  }

  private eventLabel(event: {
    number: number;
    title: string | null;
    client: { fullName: string };
  }) {
    return `№ ${event.number} ${event.title ?? event.client.fullName}`;
  }

  /** Har 30 soniyada: eslatma vaqti kelganmi (har vaqt kuniga bir marta). */
  private async tick(): Promise<void> {
    const time = this.clock();
    if (!this.config.telegram.reminderTimes.includes(time)) return;
    const slot = `${localDate(new Date(), this.timeZone)} ${time}`;
    if (this.sentSlots.has(slot)) return;
    this.sentSlots.add(slot);
    try {
      const cooks = await this.remindCooks();
      const admins = await this.remindSuperAdmins();
      this.logger.log(
        `Eslatma ${time}: oshpazlarga ${cooks} ta, super adminlarga ${admins} ta xabar.`,
      );
    } catch (error) {
      this.logger.error(`Eslatma yuborishda xato: ${(error as Error).message}`);
    }
  }

  private async check(chatId: number, linked: LinkedAccount): Promise<void> {
    const id = String(chatId);
    let sent = 0;
    if (linked.isSuperAdmin) sent = await this.remindSuperAdmins(id);
    else if (linked.can('shopping:purchase')) sent = await this.remindPurchasers(id);
    else if (linked.can('shopping:create')) sent = await this.remindCooks(id);
    if (sent === 0) await this.send(chatId, BOT_TEXT[linked.lang].nothingPending);
  }

  /** Ertangi to'ylardan bozorligi yozilmaganlari — har bir ulangan oshpazga. */
  async remindCooks(onlyChatId?: string): Promise<number> {
    const tomorrow = addDays(localDate(new Date(), this.timeZone), 1);
    const events = await this.prisma.event.findMany({
      where: {
        deletedAt: null,
        status: { not: EventStatus.CANCELLED },
        startAt: {
          gte: startOfLocalDay(tomorrow, this.timeZone),
          lt: startOfLocalDay(addDays(tomorrow, 1), this.timeZone),
        },
        shoppingLists: { none: { deletedAt: null } },
      },
      include: { client: { select: { fullName: true } } },
      orderBy: { startAt: 'asc' },
    });
    if (events.length === 0) return 0;
    const chats = onlyChatId ? [await this.recipient(onlyChatId)] : await this.cookChats();

    let sent = 0;
    for (const event of events) {
      const dishes = [event.firstDish, event.secondDish].filter(Boolean).join(', ');
      const refs = await this.toChats(chats, (lang) => {
        const texts = BOT_TEXT[lang];
        return {
          text:
            `${texts.tomorrowEvent(this.dayLabel(event.startAt, lang), this.clock(event.startAt))}\n\n` +
            `${this.eventLabel(event)}\n${texts.guests(event.guestCount)}` +
            (dishes ? `\n${texts.dishes(dishes)}` : '') +
            `\n\n${texts.writeShoppingCall}`,
          buttons: [this.link(`/kitchen/shopping?event=${event.id}`, texts.writeShopping)],
        };
      });
      sent += refs.length;
    }
    return sent;
  }

  /** Super admin hali ochmagan ro'yxatlar. */
  async remindSuperAdmins(onlyChatId?: string): Promise<number> {
    const lists = await this.prisma.shoppingList.findMany({
      where: { deletedAt: null, status: ShoppingListStatus.SUBMITTED },
      include: { ...LIST_INCLUDE, _count: { select: { items: true } } },
      orderBy: { createdAt: 'asc' },
    });
    if (lists.length === 0) return 0;
    const shown = lists.slice(0, 10);
    const chats = onlyChatId ? [await this.recipient(onlyChatId)] : await this.superAdminChats();
    const refs = await this.toChats(chats, (lang) => {
      const texts = BOT_TEXT[lang];
      const rows = shown.map((list) => {
        const what = list.event
          ? `${this.eventLabel(list.event)} (${this.dayLabel(list.event.startAt, lang)})`
          : texts.generalShopping;
        return `• ${what} — ${texts.products(list._count.items)}, ${list.createdByName}`;
      });
      return {
        text:
          `${texts.listsUnseen(lists.length)}\n\n${rows.join('\n')}` +
          (lists.length > rows.length ? `\n${texts.andMore(lists.length - rows.length)}` : ''),
        buttons: [this.listsButton(lang)],
      };
    });
    return refs.length;
  }

  /** Xaridchiga yuborilgan, hali to'liq olinmagan ro'yxatlar. */
  private async remindPurchasers(onlyChatId: string): Promise<number> {
    const lists = await this.prisma.shoppingList.findMany({
      where: { deletedAt: null, status: ShoppingListStatus.APPROVED },
      include: { ...LIST_INCLUDE, _count: { select: { items: true } } },
      orderBy: { approvedAt: 'asc' },
    });
    if (lists.length === 0) return 0;
    const { lang } = await this.recipient(onlyChatId);
    const texts = BOT_TEXT[lang];
    const rows = lists
      .slice(0, 10)
      .map(
        (list) =>
          `• ${list.event ? this.eventLabel(list.event) : texts.generalShopping} — ${texts.products(list._count.items)}`,
      );
    await this.send(
      onlyChatId,
      `${texts.listsToBuy(lists.length)}\n\n${rows.join('\n')}`,
      this.listsButton(lang),
    );
    return 1;
  }

  // ── Buyruqlar ───────────────────────────────────────────────────────────

  private async upcomingEventsText(lang: Lang): Promise<string> {
    const texts = BOT_TEXT[lang];
    const events = await this.prisma.event.findMany({
      where: {
        deletedAt: null,
        status: { not: EventStatus.CANCELLED },
        startAt: { gte: startOfLocalDay(localDate(new Date(), this.timeZone), this.timeZone) },
      },
      include: { client: { select: { fullName: true } } },
      orderBy: { startAt: 'asc' },
      take: 10,
    });
    if (events.length === 0) return texts.noUpcoming;
    const rows = events.map((event) => {
      const mark = event.status === EventStatus.REQUEST ? texts.pendingMark : '';
      return `• ${this.dayLabel(event.startAt, lang)}, ${this.clock(event.startAt)} — ${this.eventLabel(event)}, ${texts.guests(event.guestCount)}${mark}`;
    });
    return `${texts.upcomingTitle}\n\n${rows.join('\n')}`;
  }

  private async lowStockText(lang: Lang): Promise<string> {
    const texts = BOT_TEXT[lang];
    const items = await this.prisma.$queryRaw<
      {
        name: string;
        quantity: Prisma.Decimal;
        min_quantity: Prisma.Decimal;
        unit: WarehouseUnit;
      }[]
    >`SELECT name, quantity, min_quantity, unit FROM warehouse_items
      WHERE deleted_at IS NULL AND min_quantity > 0 AND quantity <= min_quantity
      ORDER BY name LIMIT 30`;
    if (items.length === 0) return texts.noLowStock;
    const rows = items.map((item) =>
      texts.lowStockRow(
        item.name,
        fmtQuantity(lang, new Prisma.Decimal(item.quantity), item.unit),
        fmtQuantity(lang, new Prisma.Decimal(item.min_quantity), item.unit),
      ),
    );
    return `${texts.lowStockTitle}\n\n${rows.join('\n')}`;
  }

  private async monthlyText(lang: Lang): Promise<string> {
    const { report } = BOT_TEXT[lang];
    const summary = await monthlyFinancials(this.prisma, this.timeZone);
    const [year = '', month = '1'] = localDate(new Date(), this.timeZone).split('-');
    return (
      `💰 ${monthTitle(lang, Number(month), year)}:\n\n` +
      `${report.events(summary.eventCount)}\n` +
      `${report.expected}: ${fmtSom(lang, Number(summary.totalExpected))}\n` +
      `${report.collected}: ${fmtSom(lang, Number(summary.totalCollected))}\n` +
      `${report.outstanding}: ${fmtSom(lang, Number(summary.totalOutstanding))}\n` +
      `${report.expenses}: ${fmtSom(lang, Number(summary.totalExpenses))}\n` +
      `${report.profit}: ${fmtSom(lang, Number(summary.netProfit))}`
    );
  }

  // ── To'ylar arxivi (yakuniy hisob-kitob) ─────────────────────────────────

  private shortDate(instant: Date): string {
    const [year = '', month = '1', day = '1'] = localDate(instant, this.timeZone).split('-');
    return `${day}.${month}.${year}`;
  }

  /** Bitta yakunlangan to'yning yakuniy hisobi — super adminlar uchun matn. */
  private completedText(acc: EventAccounting, lang: Lang): string {
    const texts = BOT_TEXT[lang];
    const { report } = texts;
    const lines = [
      `${texts.archiveCompletedTitle} — № ${acc.number} ${acc.name}`,
      `📅 ${this.shortDate(acc.startAt)} · ${texts.guests(acc.guestCount)}`,
      '———',
      `${texts.archiveAgreed}: ${fmtSom(lang, acc.agreed)}`,
      `${report.collected}: ${fmtSom(lang, acc.collected)}`,
    ];
    if (acc.debt.gt(0)) lines.push(`${report.outstanding}: ${fmtSom(lang, acc.debt)}`);
    lines.push(`${report.expenses}: ${fmtSom(lang, acc.expenses)}`);
    lines.push(`${texts.archiveProfit}: ${fmtSom(lang, acc.profit)}`);
    return lines.join('\n');
  }

  /**
   * To'y yakunlanganda (COMPLETED) super adminlarga yakuniy hisobni yuboradi — bir marta.
   * Xabar Telegram tarixida qoladi: server o'chsa ham hisob-kitob yo'qolmaydi.
   * Hech qachon so'rovni buzmaydi; bir marta yuborilgani Redis'da belgilanadi.
   */
  async reportEventCompleted(eventId: string): Promise<boolean> {
    if (!this.enabled || this.config.app.isTest) return false;
    try {
      // Faqat yakunlangan va hali yozilmagan to'y. Belgi bazada — server/Redis
      // o'chsa ham dublikat bo'lmaydi; reopen qilingan to'y ham qayta yozilmaydi.
      const pending = await this.prisma.event.findFirst({
        where: {
          id: eventId,
          deletedAt: null,
          status: EventStatus.COMPLETED,
          archivedNotifiedAt: null,
        },
        select: { id: true },
      });
      if (!pending) return false;
      const acc = await eventAccounting(this.prisma, eventId);
      if (!acc) return false;
      const chats = await this.superAdminChats();
      if (chats.length === 0) return false; // hech kim ulanmagan — keyinroq yoziladi
      const refs = await this.toChats(chats, (lang) => ({ text: this.completedText(acc, lang) }));
      if (refs.length === 0) return false;
      await this.prisma.event.update({
        where: { id: eventId },
        data: { archivedNotifiedAt: new Date() },
      });
      return true;
    } catch (error) {
      this.logger.warn(`Yakuniy hisob yuborilmadi (${eventId}): ${(error as Error).message}`);
      return false;
    }
  }

  /** /arxiv — barcha yakunlangan to'ylar: qisqa ro'yxat + to'liq PDF jadval. */
  private async sendArchive(chatId: number, lang: Lang): Promise<void> {
    const { rows, totals } = await completedEventsLedger(this.prisma);
    const texts = BOT_TEXT[lang];
    if (rows.length === 0) {
      await this.send(chatId, texts.archiveEmpty);
      return;
    }
    const recent = rows.slice(0, 12);
    const list = recent.map(
      (row) =>
        `• ${this.shortDate(row.startAt)} №${row.number} ${row.name} — ${fmtSom(lang, row.profit)}`,
    );
    const more = rows.length - recent.length;
    const text = [
      `🗂 ${texts.archiveTitle} · ${texts.archiveCount(totals.count)}`,
      '',
      ...list,
      ...(more > 0 ? [texts.andMore(more)] : []),
      '',
      `${texts.report.collected}: ${fmtSom(lang, totals.collected)}`,
      `${texts.report.expenses}: ${fmtSom(lang, totals.expenses)}`,
      `${texts.archiveProfit}: ${fmtSom(lang, totals.profit)}`,
    ].join('\n');
    await this.send(chatId, text);

    const generatedAt = `${this.shortDate(new Date())} ${this.clock()}`;
    const content = await this.pdf.render(buildEventArchive({ rows, totals, generatedAt }, lang));
    const filename = `toylar-arxivi-${localDate(new Date(), this.timeZone)}.pdf`;
    try {
      await this.api.sendDocument(
        chatId,
        { filename, content, contentType: 'application/pdf' },
        texts.archiveTitle,
      );
    } catch (error) {
      this.logger.warn(`Arxiv PDF yuborilmadi (${chatId}): ${(error as Error).message}`);
    }
  }

  /**
   * Hali botga yozilmagan barcha yakunlangan to'ylarni avtomatik yozadi — hech kim
   * buyruq bermaydi. Bot ishga tushganda va super admin botga ulanganda chaqiriladi;
   * belgi bazada bo'lgani uchun har safar faqat yangi (yozilmagan)larini yozadi.
   */
  private async backfillArchive(): Promise<void> {
    if (!this.enabled || this.config.app.isTest) return;
    try {
      const events = await this.prisma.event.findMany({
        where: { deletedAt: null, status: EventStatus.COMPLETED, archivedNotifiedAt: null },
        select: { id: true },
        orderBy: { startAt: 'asc' },
      });
      if (events.length === 0) return;
      let posted = 0;
      for (const { id } of events) {
        if (await this.reportEventCompleted(id)) {
          posted += 1;
          await this.pause(1200); // Telegram tezlik chegarasiga urilmaslik uchun
        }
      }
      if (posted > 0) this.logger.log(`Arxivga ${posted} ta yakunlangan to'y avto-yozildi.`);
    } catch (error) {
      this.logger.warn(`Arxivni avto-yozishda xato: ${(error as Error).message}`);
    }
  }

  private pause(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ── Bozorlik e'lonlari ──────────────────────────────────────────────────

  private listsButton(lang: Lang): LinkButton {
    return this.link('/shopping', BOT_TEXT[lang].openShopping);
  }

  private loadList(id: string) {
    return this.prisma.shoppingList.findUnique({ where: { id }, include: LIST_INCLUDE });
  }

  private listHead(list: ListRecord, lang: Lang): string {
    const texts = BOT_TEXT[lang];
    const event = list.event
      ? `${this.eventLabel(list.event)} — ${this.dayLabel(list.event.startAt, lang)}, ${texts.guests(list.event.guestCount)}`
      : texts.generalShoppingLong;
    return `${event}\n${texts.author(list.createdByName)}`;
  }

  /** Nima olinadi; super admin o'zgartirgan miqdorlar belgilanadi. */
  private itemRows(list: ListRecord, lang: Lang): string {
    const texts = BOT_TEXT[lang];
    const rows = list.items.slice(0, 40).map((item) => {
      let mark = '';
      if (item.requestedQuantity === null) mark = texts.addedMark;
      else if (!item.requestedQuantity.eq(item.quantity)) {
        mark = texts.cookMark(fmtQuantity(lang, item.requestedQuantity, item.unit));
      }
      return `• ${item.name} — ${fmtQuantity(lang, item.quantity, item.unit)}${mark}`;
    });
    if (list.items.length > rows.length) rows.push(texts.andMore(list.items.length - rows.length));
    return rows.join('\n');
  }

  private submittedText(list: ListRecord, lang: Lang): string {
    const texts = BOT_TEXT[lang];
    if (list.deletedAt) {
      return `${texts.listCancelled}\n\n${this.listHead(list, lang)}`;
    }
    const sent =
      list.status !== ShoppingListStatus.SUBMITTED && list.status !== ShoppingListStatus.REVIEWED;
    const edited = list.items.some(
      (item) => item.requestedQuantity === null || !item.requestedQuantity.eq(item.quantity),
    );
    const title = sent
      ? texts.listSent
      : `${texts.listNew}${edited ? `\n${texts.listEdited}` : ''}`;
    return `${title}\n\n${this.listHead(list, lang)}\n\n${this.itemRows(list, lang)}`;
  }

  private purchasedText(list: ListRecord, lang: Lang): string {
    const texts = BOT_TEXT[lang];
    const rows = list.items.slice(0, 40).map((item) => {
      if (item.skipped) return `• ${item.name} — ${texts.skipped}`;
      const unit =
        item.price && !item.quantity.isZero()
          ? ` (1 ${unitLabel(item.unit, lang)} — ${fmtSom(lang, item.price.div(item.quantity))})`
          : '';
      return `• ${item.name} — ${fmtQuantity(lang, item.quantity, item.unit)} = ${fmtSom(lang, item.price)}${unit}`;
    });
    const total = list.items.reduce(
      (sum, item) => (item.skipped || !item.price ? sum : sum.add(item.price)),
      new Prisma.Decimal(0),
    );
    return (
      `${texts.purchased(list.purchasedByName)}\n\n` +
      `${this.listHead(list, lang)}\n\n${rows.join('\n')}\n\n${texts.total(fmtSom(lang, total))}\n` +
      texts.confirmHint
    );
  }

  private purchasedButtons(list: ListRecord, lang: Lang): LinkButton[] {
    return [
      ...(list.event ? [this.link(`/events/${list.event.id}`, BOT_TEXT[lang].eventCard)] : []),
      this.listsButton(lang),
    ];
  }

  private refsOf(list: ListRecord): ListMessages {
    return (list.telegramMessages ?? {}) as ListMessages;
  }

  private async saveRefs(id: string, patch: ListMessages): Promise<void> {
    const row = await this.prisma.shoppingList.findUnique({
      where: { id },
      select: { telegramMessages: true },
    });
    const current = (row?.telegramMessages ?? {}) as ListMessages;
    await this.prisma.shoppingList.update({
      where: { id },
      data: { telegramMessages: { ...current, ...patch } as Prisma.InputJsonValue },
    });
  }

  /** Bildirishnoma hech qachon uni chaqirgan so'rovni buzmaydi. */
  private async safely(what: string, job: () => Promise<void>): Promise<void> {
    if (!this.enabled) return;
    try {
      await job();
    } catch (error) {
      this.logger.warn(`${what}: ${(error as Error).message}`);
    }
  }

  /** Yangi ro'yxat — super adminlarga. */
  notifyListSubmitted(id: string): Promise<void> {
    return this.safely("Yangi ro'yxat xabari yuborilmadi", async () => {
      const list = await this.loadList(id);
      if (!list) return;
      const refs = await this.toChats(await this.superAdminChats(), (lang) => ({
        text: this.submittedText(list, lang),
        buttons: [this.listsButton(lang)],
      }));
      await this.saveRefs(id, { submitted: refs });
    });
  }

  /** Ro'yxat tahrirlandi yoki bekor qilindi — super admindagi xabar ham yangilanadi. */
  notifyListEdited(id: string): Promise<void> {
    return this.safely('Xabar tahrirlanmadi', async () => {
      const list = await this.loadList(id);
      if (!list) return;
      await this.edit(this.refsOf(list).submitted ?? [], (lang) => ({
        text: this.submittedText(list, lang),
        buttons: [this.listsButton(lang)],
      }));
    });
  }

  /** Super admin yubordi: uning nusxasi belgilanadi, xaridchilarga topshiriladi. */
  notifyListApproved(id: string): Promise<void> {
    return this.safely('Adminga xabar yuborilmadi', async () => {
      const list = await this.loadList(id);
      if (!list) return;
      await this.edit(this.refsOf(list).submitted ?? [], (lang) => ({
        text: this.submittedText(list, lang),
        buttons: [this.listsButton(lang)],
      }));
      await this.toChats(await this.purchaserChats(), (lang) => ({
        text: `${BOT_TEXT[lang].listToBuy}\n\n${this.listHead(list, lang)}\n\n${this.itemRows(list, lang)}`,
        buttons: [this.listsButton(lang)],
      }));
    });
  }

  /** Hammasi olindi: miqdor va narxlar hisoboti — super adminlarga. */
  notifyListPurchased(id: string): Promise<void> {
    return this.safely('Xarid hisoboti yuborilmadi', async () => {
      const list = await this.loadList(id);
      if (!list) return;
      const refs = await this.toChats(await this.superAdminChats(), (lang) => ({
        text: this.purchasedText(list, lang),
        buttons: this.purchasedButtons(list, lang),
      }));
      await this.saveRefs(id, { purchased: refs });
    });
  }

  /** Xariddan keyin narx tuzatildi — Telegram'dagi hisobot ham to'g'rilanadi. */
  notifyPriceFixed(id: string): Promise<void> {
    return this.safely('Xarid hisoboti tahrirlanmadi', async () => {
      const list = await this.loadList(id);
      if (!list || list.status !== ShoppingListStatus.PURCHASED) return;
      await this.edit(this.refsOf(list).purchased ?? [], (lang) => ({
        text: this.purchasedText(list, lang),
        buttons: this.purchasedButtons(list, lang),
      }));
    });
  }

  // ── Saytdan bron so'rovi ────────────────────────────────────────────────

  /** gavhar.uz formasidan yangi so'rov — super adminlarga va sayt ruxsati borlarga. */
  notifyWebsiteLead(lead: {
    fullName: string;
    phone: string;
    eventDate: string | null;
    guestCount: number | null;
    message: string | null;
  }): Promise<void> {
    return this.safely("Sayt so'rovi xabari yuborilmadi", async () => {
      const chats = await this.chats({
        OR: [
          { role: { key: SYSTEM_ROLES.SUPER_ADMIN } },
          { role: this.withPermission('website:read') },
        ],
      });
      const phone = lead.phone.replace(/^(\+998)(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5');
      await this.toChats(chats, (lang) => {
        const texts = BOT_TEXT[lang];
        const [, month = '1', day = '1'] = (lead.eventDate ?? '').split('-');
        const details = [
          lead.eventDate ? texts.leadDate(dayText(lang, Number(month), Number(day))) : null,
          lead.guestCount ? texts.guests(lead.guestCount) : null,
        ].filter(Boolean);
        return {
          text: [
            texts.leadTitle,
            '',
            `👤 ${lead.fullName}`,
            `📞 ${phone}`,
            ...(details.length ? [`📅 ${details.join(' · ')}`] : []),
            ...(lead.message ? [`💬 ${lead.message}`] : []),
          ].join('\n'),
          buttons: [this.link('/website?tab=leads', texts.openLeads)],
        };
      });
    });
  }

  // ── Ombordan olinganlar ─────────────────────────────────────────────────

  /** Oshpaz to'y uchun ombordan oldi — super adminlarga (narxi bilan). */
  notifyStockUsage(id: string): Promise<void> {
    return this.safely('Ombor xabari yuborilmadi', async () => {
      const usage = await this.prisma.stockUsage.findUnique({
        where: { id },
        include: {
          items: { orderBy: { name: 'asc' } },
          event: {
            select: {
              id: true,
              number: true,
              title: true,
              startAt: true,
              guestCount: true,
              client: { select: { fullName: true } },
            },
          },
        },
      });
      if (!usage) return;
      // Faqat super adminlarga boradi — qiymatini ko'rsatsa bo'ladi.
      const unpriced = usage.items.filter((item) => item.totalCost === null).length;
      const total = usage.items.reduce(
        (sum, item) => (item.totalCost ? sum.add(item.totalCost) : sum),
        new Prisma.Decimal(0),
      );
      const refs = await this.toChats(await this.superAdminChats(), (lang) => {
        const texts = BOT_TEXT[lang];
        const rows = usage.items.map(
          (item) => `• ${item.name} — ${fmtQuantity(lang, item.quantity, item.unit)}`,
        );
        const cost =
          unpriced === usage.items.length
            ? texts.stockCostNone
            : texts.stockCost(fmtSom(lang, total), unpriced);
        return {
          text:
            `${texts.stockTaken}\n\n` +
            `${this.eventLabel(usage.event)} — ${this.dayLabel(usage.event.startAt, lang)}, ${texts.guests(usage.event.guestCount)}\n` +
            `${texts.takenBy(usage.takenByName)}\n\n${rows.join('\n')}\n\n${cost}`,
          buttons: [
            this.link(`/events/${usage.event.id}`, texts.eventCard),
            this.link('/warehouse', texts.warehouse),
          ],
        };
      });
      await this.prisma.stockUsage.update({
        where: { id },
        data: { telegramMessages: refs as unknown as Prisma.InputJsonValue },
      });
    });
  }

  /** Mahsulot omborga qaytdi — asl xabarga javob qilib yoziladi. */
  notifyStockReturned(stored: unknown, byName: string): Promise<void> {
    return this.safely('Qaytarish xabari yuborilmadi', async () => {
      const refs = (Array.isArray(stored) ? stored : []) as MessageRef[];
      for (const ref of refs) {
        const { lang } = await this.recipient(ref.chatId);
        await this.api
          .call('sendMessage', {
            chat_id: ref.chatId,
            text: BOT_TEXT[lang].stockReturned(byName),
            reply_parameters: { message_id: ref.messageId, allow_sending_without_reply: true },
          })
          .catch((error: Error) => this.logger.warn(`Qaytarish xabari: ${error.message}`));
      }
    });
  }
}
