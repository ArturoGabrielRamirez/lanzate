-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "deleted_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "stores_owner_id_deleted_at_idx" ON "stores"("owner_id", "deleted_at");
