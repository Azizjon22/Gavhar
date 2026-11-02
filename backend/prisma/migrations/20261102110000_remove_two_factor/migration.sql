-- Ikki bosqichli himoya olib tashlandi: kirish faqat email va parol bilan.
DROP TABLE "backup_codes";

ALTER TABLE "users" DROP COLUMN "two_factor_enabled",
DROP COLUMN "totp_secret_enc";
