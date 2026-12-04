-- Veb-sayt: rasmlar va bron so'rovlari.
CREATE TYPE "WebsiteImageSlot" AS ENUM ('HERO', 'ABOUT');
CREATE TYPE "WebsiteLeadStatus" AS ENUM ('NEW', 'CONTACTED', 'CLOSED');

CREATE TABLE "website_images" (
    "id" UUID NOT NULL,
    "slot" "WebsiteImageSlot" NOT NULL,
    "object_key" TEXT NOT NULL,
    "thumb_key" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "website_images_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "website_images_slot_sort_order_idx" ON "website_images"("slot", "sort_order");

CREATE TABLE "website_leads" (
    "id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "event_date" DATE,
    "guest_count" INTEGER,
    "message" TEXT,
    "status" "WebsiteLeadStatus" NOT NULL DEFAULT 'NEW',
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "website_leads_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "website_leads_status_created_at_idx" ON "website_leads"("status", "created_at");

-- Yangi ruxsatlar (seed ishlatilmagan prod'da ham paydo bo'lishi uchun) va ADMIN roliga standart sifatida.
INSERT INTO "permissions" ("id", "key", "resource", "action", "description") VALUES
  (gen_random_uuid(), 'website:read', 'website', 'read', 'Veb-sayt — ko''rish va so''rovlar'),
  (gen_random_uuid(), 'website:update', 'website', 'update', 'Veb-sayt — tahrirlash')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id" FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" = 'ADMIN' AND p."key" IN ('website:read', 'website:update')
ON CONFLICT DO NOTHING;
