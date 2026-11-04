-- To'y yakunlanganda yakuniy hisob Telegram botga yozilgan vaqt (NULL — hali yozilmagan).
ALTER TABLE "events" ADD COLUMN "archived_notified_at" TIMESTAMPTZ(3);
