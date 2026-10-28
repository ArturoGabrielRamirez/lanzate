-- AlterTable
ALTER TABLE "order_payments" ADD COLUMN     "surcharge_amount" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "selected_payment_method" JSONB,
ADD COLUMN     "surcharge_total" DECIMAL(10,2) NOT NULL DEFAULT 0;
