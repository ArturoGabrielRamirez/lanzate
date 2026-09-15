-- CreateEnum
CREATE TYPE "sale_event_discount_type" AS ENUM ('PERCENTAGE', 'FIXED_PRICE', 'COMBO_PRICE');

-- CreateEnum
CREATE TYPE "sale_event_scope" AS ENUM ('ALL_STORE', 'SPECIFIC_PRODUCTS', 'BUNDLE');

-- CreateEnum
CREATE TYPE "sale_event_status" AS ENUM ('ACTIVE', 'PAUSED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "sale_events" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "discount_type" "sale_event_discount_type" NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "scope" "sale_event_scope" NOT NULL,
    "status" "sale_event_status" NOT NULL DEFAULT 'ACTIVE',
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3),
    "store_id" TEXT NOT NULL,
    "bundle_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_event_products" (
    "id" TEXT NOT NULL,
    "sale_event_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_event_products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sale_events_store_id_idx" ON "sale_events"("store_id");

-- CreateIndex
CREATE INDEX "sale_events_store_id_status_idx" ON "sale_events"("store_id", "status");

-- CreateIndex
CREATE INDEX "sale_events_start_at_idx" ON "sale_events"("start_at");

-- CreateIndex
CREATE INDEX "sale_events_end_at_idx" ON "sale_events"("end_at");

-- CreateIndex
CREATE UNIQUE INDEX "sale_event_products_sale_event_id_product_id_key" ON "sale_event_products"("sale_event_id", "product_id");

-- CreateIndex
CREATE INDEX "sale_event_products_sale_event_id_idx" ON "sale_event_products"("sale_event_id");

-- CreateIndex
CREATE INDEX "sale_event_products_product_id_idx" ON "sale_event_products"("product_id");

-- AddForeignKey
ALTER TABLE "sale_events" ADD CONSTRAINT "sale_events_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_events" ADD CONSTRAINT "sale_events_bundle_id_fkey" FOREIGN KEY ("bundle_id") REFERENCES "product_bundles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_event_products" ADD CONSTRAINT "sale_event_products_sale_event_id_fkey" FOREIGN KEY ("sale_event_id") REFERENCES "sale_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_event_products" ADD CONSTRAINT "sale_event_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
