/*
  Warnings:

  - You are about to drop the `store_payment_methods` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "store_payment_methods" DROP CONSTRAINT "store_payment_methods_store_id_fkey";

-- DropTable
DROP TABLE "store_payment_methods";

-- CreateTable
CREATE TABLE "branch_payment_methods" (
    "id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "method" "OrderPaymentMethod" NOT NULL,
    "label" TEXT,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "surcharge_rate" DECIMAL(5,4) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branch_payment_methods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "branch_payment_methods_branch_id_idx" ON "branch_payment_methods"("branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "branch_payment_methods_branch_id_method_key" ON "branch_payment_methods"("branch_id", "method");

-- AddForeignKey
ALTER TABLE "branch_payment_methods" ADD CONSTRAINT "branch_payment_methods_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
