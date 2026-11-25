-- CreateEnum
CREATE TYPE "WithdrawalRequestStatus" AS ENUM ('RECEIVED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED');

-- CreateTable
CREATE TABLE "withdrawal_requests" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "order_id" TEXT,
    "customer_name" TEXT NOT NULL,
    "customer_email" TEXT NOT NULL,
    "order_reference" TEXT,
    "comment" TEXT,
    "status" "WithdrawalRequestStatus" NOT NULL DEFAULT 'RECEIVED',
    "rejection_reason" TEXT,
    "is_late" BOOLEAN NOT NULL DEFAULT false,
    "client_ip_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "responded_at" TIMESTAMP(3),

    CONSTRAINT "withdrawal_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "withdrawal_requests_code_key" ON "withdrawal_requests"("code");

-- CreateIndex
CREATE INDEX "withdrawal_requests_store_id_status_created_at_idx" ON "withdrawal_requests"("store_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "withdrawal_requests_store_id_client_ip_hash_created_at_idx" ON "withdrawal_requests"("store_id", "client_ip_hash", "created_at");

-- CreateIndex
CREATE INDEX "withdrawal_requests_store_id_customer_email_created_at_idx" ON "withdrawal_requests"("store_id", "customer_email", "created_at");

-- AddForeignKey
ALTER TABLE "withdrawal_requests" ADD CONSTRAINT "withdrawal_requests_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawal_requests" ADD CONSTRAINT "withdrawal_requests_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

