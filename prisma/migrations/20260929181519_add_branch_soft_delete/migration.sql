-- AlterTable
ALTER TABLE "branches" ADD COLUMN     "deleted_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "branches_store_id_deleted_at_idx" ON "branches"("store_id", "deleted_at");
