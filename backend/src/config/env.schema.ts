import { z } from 'zod';

const booleanString = (fallback: 'true' | 'false') =>
  z
    .enum(['true', 'false'])
    .default(fallback)
    .transform((value) => value === 'true');

const secret = (name: string) =>
  z.string().min(32, `${name} kamida 32 belgidan iborat bo'lishi kerak`);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    TZ: z.string().min(1).default('Asia/Tashkent'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    API_PORT: z.coerce.number().int().min(1).max(65535).default(4100),
    APP_URL: z.string().url(),
    /**
     * Mijozlar sayti (gavhar.uz) manzillari, vergul bilan: "https://gavhar.uz,https://www.gavhar.uz".
     * CORS ularga ham ochiq — sayt boshqa domendan ochiq API'ni (`/public/*`) chaqiradi.
     */
    SITE_URLS: z
      .string()
      .default('')
      .refine(
        (value) =>
          value
            .split(',')
            .map((url) => url.trim())
            .filter(Boolean)
            .every((url) => /^https?:\/\/[^\s/]+$/.test(url.replace(/\/+$/, ''))),
        'SITE_URLS — vergul bilan ajratilgan http(s) manzillar bo‘lsin',
      ),
    SWAGGER_ENABLED: booleanString('false'),

    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\/.+/, "PostgreSQL URL bo'lishi kerak"),
    REDIS_URL: z.string().regex(/^rediss?:\/\/.+/, "Redis URL bo'lishi kerak"),

    JWT_ACCESS_SECRET: secret('JWT_ACCESS_SECRET'),
    JWT_ACCESS_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    PASSWORD_PEPPER: secret('PASSWORD_PEPPER'),
    COOKIE_SECURE: booleanString('true'),
    /**
     * Ishlab chiqish uchun parolsiz "tezkor kirish" (rol tanlab kirish). Xavfsizlikni
     * butunlay o'chiradi — production'da yoqib bo'lmaydi.
     */
    DEV_LOGIN_ENABLED: booleanString('false'),

    /** @BotFather bergan token; bo'sh bo'lsa Telegram bot o'chiq. */
    TELEGRAM_BOT_TOKEN: z.string().trim().default(''),
    /**
     * Bot tugmalari ochadigan sayt manzili (bo'sh bo'lsa — APP_URL). https bo'lsa,
     * tugmalar Telegram ichida Mini App bo'lib ochiladi.
     */
    TELEGRAM_WEB_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().url().optional(),
    ),
    /** Kunlik eslatmalar vaqti (Toshkent), vergul bilan: "09:00,20:00". */
    TELEGRAM_REMINDER_TIMES: z
      .string()
      .default('09:00,20:00')
      .refine(
        (value) =>
          value.trim() === '' ||
          value.split(',').every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time.trim())),
        'Vaqtlar SS:DD ko‘rinishida, vergul bilan ajratilgan bo‘lsin',
      ),

    /**
     * Serverда kutilmagan (5xx) xato bo'lganда aniq tafsilotni yuboradigan
     * ALOHIDA xato-xabarchi bot tokeni (asosiy botдан mustaqil). Bo'sh bo'lsa — o'chiq.
     */
    ERROR_ALERT_BOT_TOKEN: z.string().trim().default(''),
    /** Xato xabarlari yuboriladigan chat ID (o'zingiz yoki guruh). Bo'sh bo'lsa — o'chiq. */
    ERROR_ALERT_CHAT_ID: z.string().trim().default(''),

    S3_ENDPOINT: z.string().url(),
    S3_PUBLIC_ENDPOINT: z.string().url(),
    S3_REGION: z.string().min(1).default('us-east-1'),
    S3_ACCESS_KEY: z.string().min(3),
    S3_SECRET_KEY: z.string().min(8),
    S3_BUCKET_ORIGINALS: z.string().min(3),
    S3_BUCKET_DERIVATIVES: z.string().min(3),
    S3_FORCE_PATH_STYLE: booleanString('true'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;

    if (env.DEV_LOGIN_ENABLED) {
      ctx.addIssue({
        code: 'custom',
        path: ['DEV_LOGIN_ENABLED'],
        message: "production'da false bo'lishi shart (parolsiz kirish)",
      });
    }
    if (!env.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: "production'da true bo'lishi shart",
      });
    }
    if (!env.APP_URL.startsWith('https://')) {
      ctx.addIssue({
        code: 'custom',
        path: ['APP_URL'],
        message: "production'da https bo'lishi shart",
      });
    }
    if (env.JWT_ACCESS_SECRET === env.PASSWORD_PEPPER) {
      ctx.addIssue({
        code: 'custom',
        path: ['PASSWORD_PEPPER'],
        message: "JWT_ACCESS_SECRET bilan bir xil bo'lmasligi kerak",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Xato xabarida faqat o'zgaruvchi nomi va sabab chiqadi — qiymatlar (sirlar)
 * hech qachon logga tushmaydi.
 */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (result.success) return result.data;

  const lines = result.error.issues.map(
    (issue) => `  - ${issue.path.join('.') || '(env)'}: ${issue.message}`,
  );
  throw new Error(`Muhit o'zgaruvchilari noto'g'ri:\n${lines.join('\n')}`);
}
