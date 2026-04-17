-- AlterTable
ALTER TABLE "branch_payment_methods" ADD COLUMN     "show_in_storefront" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "branches" ADD COLUMN     "delivery_flat_rate" DECIMAL(10,2),
ADD COLUMN     "supports_delivery" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "supports_pickup" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "store_themes" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Tema sin nombre',
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "primary_color" TEXT NOT NULL DEFAULT '#6366f1',
    "background_color" TEXT NOT NULL DEFAULT '#ffffff',
    "text_color" TEXT NOT NULL DEFAULT '#111827',
    "border_radius" TEXT NOT NULL DEFAULT 'md',
    "font_family" TEXT NOT NULL DEFAULT 'sans',
    "header_layout" TEXT NOT NULL DEFAULT 'left',
    "show_header_logo" BOOLEAN NOT NULL DEFAULT true,
    "show_footer" BOOLEAN NOT NULL DEFAULT true,
    "home_sections" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_themes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_checkout_settings" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "pay_later_enabled" BOOLEAN NOT NULL DEFAULT true,
    "fiado_enabled" BOOLEAN NOT NULL DEFAULT false,
    "multiple_payments_enabled" BOOLEAN NOT NULL DEFAULT false,
    "shipping_flat_rate" DECIMAL(10,2),
    "shipping_free_above" DECIMAL(10,2),
    "minimum_order_amount" DECIMAL(10,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_checkout_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_themes_store_id_idx" ON "store_themes"("store_id");

-- CreateIndex
CREATE INDEX "store_themes_store_id_is_active_idx" ON "store_themes"("store_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "store_checkout_settings_store_id_key" ON "store_checkout_settings"("store_id");

-- AddForeignKey
ALTER TABLE "store_themes" ADD CONSTRAINT "store_themes_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_checkout_settings" ADD CONSTRAINT "store_checkout_settings_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
