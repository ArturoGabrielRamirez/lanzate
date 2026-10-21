-- CreateEnum
CREATE TYPE "StoreAlertType" AS ENUM ('NEAR_EXPIRY', 'EXPIRED', 'PENDING_CREDIT');

-- CreateTable
CREATE TABLE "store_alert_dismissals" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "alertType" "StoreAlertType" NOT NULL,
    "dismissed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_alert_dismissals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_alert_dismissals_store_id_user_id_idx" ON "store_alert_dismissals"("store_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "store_alert_dismissals_user_id_batch_id_alertType_key" ON "store_alert_dismissals"("user_id", "batch_id", "alertType");

-- AddForeignKey
ALTER TABLE "store_alert_dismissals" ADD CONSTRAINT "store_alert_dismissals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_alert_dismissals" ADD CONSTRAINT "store_alert_dismissals_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_alert_dismissals" ADD CONSTRAINT "store_alert_dismissals_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "product_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
