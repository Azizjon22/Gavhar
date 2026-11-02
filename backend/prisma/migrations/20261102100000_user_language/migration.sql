-- Telegram xabarlari foydalanuvchi veb-ilovada tanlagan tilda yuboriladi.
ALTER TABLE "users" ADD COLUMN "language" TEXT NOT NULL DEFAULT 'uz';
