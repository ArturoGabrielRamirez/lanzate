-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'ORDER_PAID';

-- AlterTable
ALTER TABLE "inventory_reservations" ADD COLUMN     "expires_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "client_ip_hash" TEXT;

-- AlterTable
ALTER TABLE "store_checkout_settings" ADD COLUMN     "reservation_hours_other" INTEGER NOT NULL DEFAULT 48,
ADD COLUMN     "reservation_minutes_mercado_pago" INTEGER NOT NULL DEFAULT 30;

-- CreateIndex
CREATE INDEX "inventory_reservations_status_expires_at_idx" ON "inventory_reservations"("status", "expires_at");

-- CreateIndex
CREATE INDEX "orders_store_id_client_ip_hash_created_at_idx" ON "orders"("store_id", "client_ip_hash", "created_at");
