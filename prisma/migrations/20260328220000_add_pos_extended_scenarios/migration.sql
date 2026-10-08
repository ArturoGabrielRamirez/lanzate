-- Add AWAITING_STOCK to FulfillmentStatus (pre-venta)
ALTER TYPE "FulfillmentStatus" ADD VALUE 'AWAITING_STOCK';

-- Add QUOTE to OrderLifecycleStatus (cotización/presupuesto)
ALTER TYPE "OrderLifecycleStatus" ADD VALUE 'QUOTE';

-- Add ACCOUNT to OrderPaymentMethod (cuenta corriente)
ALTER TYPE "OrderPaymentMethod" ADD VALUE 'ACCOUNT';

-- Add quote_expires_at to orders (vencimiento de cotización)
ALTER TABLE "orders" ADD COLUMN "quote_expires_at" TIMESTAMP(3);

-- Add store_customer_id to orders (FK futura a StoreCustomer para cuenta corriente)
ALTER TABLE "orders" ADD COLUMN "store_customer_id" TEXT;

-- Index for store_customer_id
CREATE INDEX "orders_store_customer_id_idx" ON "orders"("store_customer_id");
