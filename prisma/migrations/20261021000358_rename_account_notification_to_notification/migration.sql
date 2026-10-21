-- Hand-written migration: renames AccountNotification -> Notification
-- preserving existing rows (prisma migrate dev would have dropped/recreated
-- the table since the model rename + storeId addition look like a new
-- table to its diff engine).

-- RenameEnum
ALTER TYPE "AccountNotificationType" RENAME TO "NotificationType";

-- AlterEnum: add new store-scoped business event values
ALTER TYPE "NotificationType" ADD VALUE 'ORDER_RECEIVED';
ALTER TYPE "NotificationType" ADD VALUE 'ORDER_CANCELLED';
ALTER TYPE "NotificationType" ADD VALUE 'REFUND_PROCESSED';
ALTER TYPE "NotificationType" ADD VALUE 'PRODUCT_CREATED';
ALTER TYPE "NotificationType" ADD VALUE 'BATCH_ADJUSTMENT_SUBMITTED';
ALTER TYPE "NotificationType" ADD VALUE 'BATCH_ADJUSTMENT_APPROVED';

-- RenameTable
ALTER TABLE "account_notifications" RENAME TO "notifications";

-- RenameConstraint (keep names aligned with what Prisma would generate for the new model name)
ALTER TABLE "notifications" RENAME CONSTRAINT "account_notifications_pkey" TO "notifications_pkey";
ALTER TABLE "notifications" RENAME CONSTRAINT "account_notifications_user_id_fkey" TO "notifications_user_id_fkey";

-- RenameIndex
ALTER INDEX "account_notifications_user_id_read_at_idx" RENAME TO "notifications_user_id_read_at_idx";

-- AddColumn
ALTER TABLE "notifications" ADD COLUMN "store_id" TEXT;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "notifications_store_id_created_at_idx" ON "notifications"("store_id", "created_at");
