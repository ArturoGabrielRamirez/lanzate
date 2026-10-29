-- CreateTable
CREATE TABLE "order_refund_items" (
    "id" TEXT NOT NULL,
    "order_refund_id" TEXT NOT NULL,
    "order_item_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "return_to_stock" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_refund_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "order_refund_items_order_item_id_idx" ON "order_refund_items"("order_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_refund_items_order_refund_id_order_item_id_key" ON "order_refund_items"("order_refund_id", "order_item_id");

-- AddForeignKey
ALTER TABLE "order_refund_items" ADD CONSTRAINT "order_refund_items_order_refund_id_fkey" FOREIGN KEY ("order_refund_id") REFERENCES "order_refunds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_refund_items" ADD CONSTRAINT "order_refund_items_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
