-- AlterTable
ALTER TABLE "product_variants" ADD COLUMN     "deleted_sku" TEXT;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "deleted_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "products_store_id_deleted_at_idx" ON "products"("store_id", "deleted_at");
