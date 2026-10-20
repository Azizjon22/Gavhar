-- Menyu paketi narxi alohida; jami = paket + qo'shimcha opsiyalar.
ALTER TABLE "events" ADD COLUMN "package_amount" DECIMAL(18,2);

UPDATE "events" SET "package_amount" = "total_amount" WHERE "package_amount" IS NULL;

ALTER TABLE "events" ALTER COLUMN "package_amount" SET NOT NULL;

CREATE TABLE "extra_options" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "default_price" DECIMAL(18,2),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "extra_options_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "event_extras" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "extra_option_id" UUID,
    "name" TEXT NOT NULL,
    "price" DECIMAL(18,2) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_extras_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "extra_options_deleted_at_sort_order_idx" ON "extra_options"("deleted_at", "sort_order");

CREATE INDEX "event_extras_event_id_idx" ON "event_extras"("event_id");

ALTER TABLE "event_extras" ADD CONSTRAINT "event_extras_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "event_extras" ADD CONSTRAINT "event_extras_extra_option_id_fkey" FOREIGN KEY ("extra_option_id") REFERENCES "extra_options"("id") ON DELETE SET NULL ON UPDATE CASCADE;
