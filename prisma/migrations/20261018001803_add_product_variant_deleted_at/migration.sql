-- AlterTable
ALTER TABLE "product_variants" ADD COLUMN     "deleted_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "product_variants_product_id_deleted_at_idx" ON "product_variants"("product_id", "deleted_at");
