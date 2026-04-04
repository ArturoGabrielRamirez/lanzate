-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "store_payment_methods" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "method" "OrderPaymentMethod" NOT NULL,
    "label" TEXT,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "surcharge_rate" DECIMAL(5,4) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_payment_methods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_payment_methods_store_id_idx" ON "store_payment_methods"("store_id");

-- CreateIndex
CREATE UNIQUE INDEX "store_payment_methods_store_id_method_key" ON "store_payment_methods"("store_id", "method");

-- AddForeignKey
ALTER TABLE "store_payment_methods" ADD CONSTRAINT "store_payment_methods_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
