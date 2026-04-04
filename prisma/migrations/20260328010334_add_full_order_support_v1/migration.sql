/*
  Warnings:

  - A unique constraint covering the columns `[store_id,sale_number]` on the table `orders` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[store_id,channel,client_reference_id]` on the table `orders` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `currency` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `fulfillment_id` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `line_subtotal` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `line_total` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `product_name_snapshot` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `unit_price` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `channel` to the `orders` table without a default value. This is not possible if the table is not empty.
  - Added the required column `sale_number` to the `orders` table without a default value. This is not possible if the table is not empty.
  - Added the required column `subtotal` to the `orders` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "OrderChannel" AS ENUM ('POS', 'STOREFRONT');

-- CreateEnum
CREATE TYPE "OrderLifecycleStatus" AS ENUM ('OPEN', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OrderPaymentStatus" AS ENUM ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "FulfillmentType" AS ENUM ('DELIVERY', 'PICKUP', 'DIGITAL');

-- CreateEnum
CREATE TYPE "FulfillmentStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'FAILED');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('AWAITING_COURIER', 'IN_TRANSIT', 'ARRIVING', 'DELIVERED');

-- CreateEnum
CREATE TYPE "PickupStatus" AS ENUM ('IN_PREPARATION', 'READY_FOR_PICKUP', 'PICKED_UP');

-- CreateEnum
CREATE TYPE "DigitalStatus" AS ENUM ('PENDING', 'AVAILABLE', 'DELIVERED', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "OrderPaymentMethod" AS ENUM ('CASH', 'CARD', 'TRANSFER', 'MERCADOPAGO', 'OTHER');

-- CreateEnum
CREATE TYPE "OrderPaymentProvider" AS ENUM ('MERCADOPAGO');

-- CreateEnum
CREATE TYPE "OrderPaymentTxnStatus" AS ENUM ('PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OrderRefundStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "StockReturnMode" AS ENUM ('NONE', 'RESTOCK_ALL', 'RESTOCK_ITEMS');

-- CreateEnum
CREATE TYPE "InventoryMovementType" AS ENUM ('SALE_DEDUCT', 'CANCEL_RESTOCK', 'RETURN_RESTOCK', 'MANUAL_ADJUSTMENT');

-- CreateEnum
CREATE TYPE "OrderEventType" AS ENUM ('CREATED', 'STATUS_CHANGED', 'PAYMENT_UPDATED', 'FULFILLMENT_UPDATED', 'CANCELLED', 'REFUNDED', 'NOTE_ADDED');

-- DropIndex
DROP INDEX "orders_branch_id_idx";

-- DropIndex
DROP INDEX "orders_store_id_idx";

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "currency" TEXT NOT NULL,
ADD COLUMN     "fulfillment_id" TEXT NOT NULL,
ADD COLUMN     "is_digital_snapshot" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "line_discount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "line_subtotal" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "line_tax" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "line_total" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "product_name_snapshot" TEXT NOT NULL,
ADD COLUMN     "unit_price" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "variant_sku_snapshot" TEXT;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "cancelled_at" TIMESTAMP(3),
ADD COLUMN     "channel" "OrderChannel" NOT NULL,
ADD COLUMN     "client_reference_id" TEXT,
ADD COLUMN     "completed_at" TIMESTAMP(3),
ADD COLUMN     "created_by_user_id" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'ARS',
ADD COLUMN     "customer_email" TEXT,
ADD COLUMN     "customer_name" TEXT,
ADD COLUMN     "customer_phone" TEXT,
ADD COLUMN     "customer_user_id" TEXT,
ADD COLUMN     "discount_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "internal_notes" TEXT,
ADD COLUMN     "lifecycle_status" "OrderLifecycleStatus" NOT NULL DEFAULT 'OPEN',
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "paid_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "payment_status" "OrderPaymentStatus" NOT NULL DEFAULT 'UNPAID',
ADD COLUMN     "placed_at" TIMESTAMP(3),
ADD COLUMN     "pos_device_id" TEXT,
ADD COLUMN     "sale_number" INTEGER NOT NULL,
ADD COLUMN     "shipping_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "subtotal" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "tax_total" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "order_fulfillments" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "type" "FulfillmentType" NOT NULL,
    "status" "FulfillmentStatus" NOT NULL DEFAULT 'PENDING',
    "delivery_status" "DeliveryStatus",
    "pickup_status" "PickupStatus",
    "digital_status" "DigitalStatus",
    "branch_id" TEXT NOT NULL,
    "address" JSONB,
    "delivery_notes" TEXT,
    "carrier" TEXT,
    "tracking_number" TEXT,
    "pickup_notes" TEXT,
    "download_url" TEXT,
    "download_limit" INTEGER,
    "expires_at" TIMESTAMP(3),
    "scheduled_for" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_fulfillments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_payments" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "method" "OrderPaymentMethod" NOT NULL,
    "provider" "OrderPaymentProvider",
    "status" "OrderPaymentTxnStatus" NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'ARS',
    "paid_at" TIMESTAMP(3),
    "metadata" JSONB,
    "mp_payment_id" TEXT,
    "mp_merchant_order_id" TEXT,
    "mp_preference_id" TEXT,
    "mp_external_reference" TEXT,
    "mp_status" TEXT,
    "mp_status_detail" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_refunds" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "order_payment_id" TEXT,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'ARS',
    "status" "OrderRefundStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "processed_at" TIMESTAMP(3),
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_payment_webhook_events" (
    "id" TEXT NOT NULL,
    "provider" "OrderPaymentProvider" NOT NULL,
    "provider_event_id" TEXT,
    "topic" TEXT,
    "type" TEXT,
    "payload" JSONB NOT NULL,
    "payload_hash" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),
    "processing_error" TEXT,
    "order_payment_id" TEXT,

    CONSTRAINT "order_payment_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_cancellations" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "cancelled_by_user_id" TEXT,
    "reason_code" TEXT,
    "reason_text" TEXT,
    "stock_return_mode" "StockReturnMode" NOT NULL DEFAULT 'NONE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_events" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "event_type" "OrderEventType" NOT NULL,
    "from" JSONB,
    "to" JSONB,
    "actor_user_id" TEXT,
    "message" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_movements" (
    "id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "type" "InventoryMovementType" NOT NULL,
    "quantityDelta" INTEGER NOT NULL,
    "order_id" TEXT,
    "order_item_id" TEXT,
    "order_refund_id" TEXT,
    "created_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,

    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "order_fulfillments_order_id_idx" ON "order_fulfillments"("order_id");

-- CreateIndex
CREATE INDEX "order_fulfillments_type_status_idx" ON "order_fulfillments"("type", "status");

-- CreateIndex
CREATE INDEX "order_fulfillments_branch_id_idx" ON "order_fulfillments"("branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_payments_mp_payment_id_key" ON "order_payments"("mp_payment_id");

-- CreateIndex
CREATE INDEX "order_payments_order_id_idx" ON "order_payments"("order_id");

-- CreateIndex
CREATE INDEX "order_payments_mp_merchant_order_id_idx" ON "order_payments"("mp_merchant_order_id");

-- CreateIndex
CREATE INDEX "order_payments_mp_external_reference_idx" ON "order_payments"("mp_external_reference");

-- CreateIndex
CREATE INDEX "order_payments_mp_preference_id_idx" ON "order_payments"("mp_preference_id");

-- CreateIndex
CREATE INDEX "order_refunds_order_id_idx" ON "order_refunds"("order_id");

-- CreateIndex
CREATE INDEX "order_refunds_order_payment_id_idx" ON "order_refunds"("order_payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_payment_webhook_events_payload_hash_key" ON "order_payment_webhook_events"("payload_hash");

-- CreateIndex
CREATE INDEX "order_payment_webhook_events_provider_provider_event_id_idx" ON "order_payment_webhook_events"("provider", "provider_event_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_cancellations_order_id_key" ON "order_cancellations"("order_id");

-- CreateIndex
CREATE INDEX "order_events_order_id_created_at_idx" ON "order_events"("order_id", "created_at");

-- CreateIndex
CREATE INDEX "inventory_movements_branch_id_variant_id_created_at_idx" ON "inventory_movements"("branch_id", "variant_id", "created_at");

-- CreateIndex
CREATE INDEX "inventory_movements_order_id_idx" ON "inventory_movements"("order_id");

-- CreateIndex
CREATE INDEX "inventory_movements_order_refund_id_idx" ON "inventory_movements"("order_refund_id");

-- CreateIndex
CREATE INDEX "order_items_fulfillment_id_idx" ON "order_items"("fulfillment_id");

-- CreateIndex
CREATE INDEX "orders_store_id_branch_id_created_at_idx" ON "orders"("store_id", "branch_id", "created_at");

-- CreateIndex
CREATE INDEX "orders_store_id_lifecycle_status_idx" ON "orders"("store_id", "lifecycle_status");

-- CreateIndex
CREATE INDEX "orders_store_id_payment_status_idx" ON "orders"("store_id", "payment_status");

-- CreateIndex
CREATE INDEX "orders_client_reference_id_idx" ON "orders"("client_reference_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_store_id_sale_number_key" ON "orders"("store_id", "sale_number");

-- CreateIndex
CREATE UNIQUE INDEX "orders_store_id_channel_client_reference_id_key" ON "orders"("store_id", "channel", "client_reference_id");

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_fulfillment_id_fkey" FOREIGN KEY ("fulfillment_id") REFERENCES "order_fulfillments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_fulfillments" ADD CONSTRAINT "order_fulfillments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_fulfillments" ADD CONSTRAINT "order_fulfillments_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_refunds" ADD CONSTRAINT "order_refunds_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_refunds" ADD CONSTRAINT "order_refunds_order_payment_id_fkey" FOREIGN KEY ("order_payment_id") REFERENCES "order_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_payment_webhook_events" ADD CONSTRAINT "order_payment_webhook_events_order_payment_id_fkey" FOREIGN KEY ("order_payment_id") REFERENCES "order_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_cancellations" ADD CONSTRAINT "order_cancellations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
