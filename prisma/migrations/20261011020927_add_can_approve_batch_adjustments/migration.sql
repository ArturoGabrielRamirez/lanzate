-- AlterTable
ALTER TABLE "store_employees" ADD COLUMN     "can_approve_batch_adjustments" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "store_invitations" ADD COLUMN     "can_approve_batch_adjustments" BOOLEAN NOT NULL DEFAULT false;
