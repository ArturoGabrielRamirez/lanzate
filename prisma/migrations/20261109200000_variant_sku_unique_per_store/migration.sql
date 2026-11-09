-- SKU unique per store, not across the whole database
-- (agent-os/audits/sales-bajo-sku-per-store.md). Each variant gets its
-- product's store; a product never changes store.

-- AlterTable: nullable first, filled from the product, then required
ALTER TABLE "product_variants" ADD COLUMN "store_id" TEXT;

UPDATE "product_variants" pv
SET "store_id" = p."store_id"
FROM "products" p
WHERE p."id" = pv."product_id";

ALTER TABLE "product_variants" ALTER COLUMN "store_id" SET NOT NULL;

-- DropIndex
DROP INDEX "product_variants_sku_idx";

-- DropIndex
DROP INDEX "product_variants_sku_key";

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_store_id_sku_key" ON "product_variants"("store_id", "sku");

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
