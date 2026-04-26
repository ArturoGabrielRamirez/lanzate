-- AlterTable
ALTER TABLE "store_checkout_settings" ADD COLUMN     "allow_guest_checkout" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "default_fulfillment_type" TEXT NOT NULL DEFAULT 'PICKUP',
ADD COLUMN     "maximum_order_amount" DECIMAL(10,2);

-- CreateTable
CREATE TABLE "store_pos_settings" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "default_checkout_mode" TEXT NOT NULL DEFAULT 'PAID',
    "deposit_default_percent" DECIMAL(5,2) NOT NULL DEFAULT 30,
    "quote_default_expiration_days" INTEGER NOT NULL DEFAULT 7,
    "default_fulfillment_type" TEXT NOT NULL DEFAULT 'PICKUP',
    "customer_requirement" TEXT NOT NULL DEFAULT 'OPTIONAL',
    "allow_price_override" BOOLEAN NOT NULL DEFAULT false,
    "allow_custom_products" BOOLEAN NOT NULL DEFAULT true,
    "allow_cashier_discounts" BOOLEAN NOT NULL DEFAULT true,
    "max_discount_percent" DECIMAL(5,2) NOT NULL DEFAULT 100,
    "show_product_cost" BOOLEAN NOT NULL DEFAULT false,
    "round_totals" BOOLEAN NOT NULL DEFAULT false,
    "ask_for_order_notes" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_pos_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_alert_settings" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "alerts_enabled" BOOLEAN NOT NULL DEFAULT true,
    "new_order_email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "new_order_email" TEXT,
    "low_stock_email_enabled" BOOLEAN NOT NULL DEFAULT false,
    "low_stock_email" TEXT,
    "low_stock_threshold_override" INTEGER,
    "daily_summary_enabled" BOOLEAN NOT NULL DEFAULT false,
    "daily_summary_email" TEXT,
    "daily_summary_hour" INTEGER NOT NULL DEFAULT 8,
    "weekly_report_enabled" BOOLEAN NOT NULL DEFAULT false,
    "weekly_report_email" TEXT,
    "weekly_report_day" INTEGER NOT NULL DEFAULT 1,
    "order_cancelled_enabled" BOOLEAN NOT NULL DEFAULT false,
    "order_cancelled_email" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_alert_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "store_pos_settings_store_id_key" ON "store_pos_settings"("store_id");

-- CreateIndex
CREATE UNIQUE INDEX "store_alert_settings_store_id_key" ON "store_alert_settings"("store_id");

-- AddForeignKey
ALTER TABLE "store_pos_settings" ADD CONSTRAINT "store_pos_settings_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_alert_settings" ADD CONSTRAINT "store_alert_settings_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
