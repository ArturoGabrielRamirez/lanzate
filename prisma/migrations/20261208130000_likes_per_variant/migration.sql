-- Likes move from the product to one of its variants. product_likes.variant_id is NOT NULL and the only
-- rows are test data, so they go first (and their events: a PRODUCT event now needs a variant).
DELETE FROM "product_likes";
DELETE FROM "like_events" WHERE "target_type" = 'PRODUCT';

-- DropIndex
DROP INDEX "product_likes_user_id_product_id_key";

-- AlterTable
ALTER TABLE "like_events" ADD COLUMN     "variant_id" TEXT;

-- AlterTable
ALTER TABLE "product_likes" ADD COLUMN     "variant_id" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "like_events_variant_id_created_at_idx" ON "like_events"("variant_id", "created_at");

-- CreateIndex
CREATE INDEX "product_likes_variant_id_idx" ON "product_likes"("variant_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_likes_user_id_variant_id_key" ON "product_likes"("user_id", "variant_id");

-- AddForeignKey
ALTER TABLE "product_likes" ADD CONSTRAINT "product_likes_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A PRODUCT event must say which variant (Prisma cannot express this check)
ALTER TABLE "like_events" ADD CONSTRAINT "like_events_variant_required" CHECK ("target_type" <> 'PRODUCT' OR "variant_id" IS NOT NULL);
