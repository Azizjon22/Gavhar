import { Injectable } from '@nestjs/common';
import { AppConfigService } from '@/config/app-config.service';

/**
 * Telegram Bot API'ga chaqiruv. Alohida qatlam — testlarda haqiqiy Telegram o'rniga
 * soxtasi qo'yiladi (yuborilgan xabarlar yoziladi).
 */
@Injectable()
export class TelegramApi {
  constructor(private readonly config: AppConfigService) {}

  get token(): string {
    return this.config.telegram.token;
  }

  async call<T = unknown>(
    method: string,
    body: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<T> {
    const response = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: signal ?? AbortSignal.timeout(15_000),
    });
    const data = (await response.json()) as { ok: boolean; result: T; description?: string };
    if (!data.ok) throw new Error(data.description ?? `Telegram ${method} bajarilmadi`);
    return data.result;
  }

  /**
   * Fayl yuborish (PDF va h.k.). Telegram WebView faylni yuklab ololmaydi, shuning
   * uchun hujjat bevosita foydalanuvchining bot chatiga `multipart/form-data` bilan
   * jo'natiladi — u Telegramda saqlab, ulashib yoki chop etib oladi.
   */
  async sendDocument(
    chatId: number | string,
    file: { filename: string; content: Buffer; contentType?: string },
    caption?: string,
  ): Promise<void> {
    const form = new FormData();
    form.append('chat_id', String(chatId));
    if (caption) form.append('caption', caption);
    form.append(
      'document',
      // Node Buffer'ni DOM Blob kutadigan Uint8Array'ga o'tkazamiz.
      new Blob([Uint8Array.from(file.content)], {
        type: file.contentType ?? 'application/octet-stream',
      }),
      file.filename,
    );
    const response = await fetch(`https://api.telegram.org/bot${this.token}/sendDocument`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    const data = (await response.json()) as { ok: boolean; description?: string };
    if (!data.ok) throw new Error(data.description ?? 'Telegram sendDocument bajarilmadi');
  }
}
