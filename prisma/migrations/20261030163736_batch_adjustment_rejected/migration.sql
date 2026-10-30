-- AlterEnum
ALTER TYPE "BatchAdjustmentStatus" ADD VALUE 'REJECTED';

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'BATCH_ADJUSTMENT_REJECTED';

-- AlterTable
ALTER TABLE "batch_adjustments" ADD COLUMN     "rejected_at" TIMESTAMP(3),
ADD COLUMN     "rejected_by_id" TEXT,
ADD COLUMN     "rejection_reason" TEXT;

-- AddForeignKey
ALTER TABLE "batch_adjustments" ADD CONSTRAINT "batch_adjustments_rejected_by_id_fkey" FOREIGN KEY ("rejected_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
