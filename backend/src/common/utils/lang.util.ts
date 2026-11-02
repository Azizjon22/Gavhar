/** Foydalanuvchi tili: hujjatlar va Telegram xabarlari shu tilda tuziladi. */
export type Lang = 'uz' | 'ru';

export const toLang = (value: string | null | undefined): Lang =>
  value?.toLowerCase().startsWith('ru') ? 'ru' : 'uz';
