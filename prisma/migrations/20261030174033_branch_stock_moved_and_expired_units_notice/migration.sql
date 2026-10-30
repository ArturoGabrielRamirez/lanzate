-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'ORDER_EXPIRED_UNITS';

-- AlterTable
ALTER TABLE "branches" ADD COLUMN     "stock_moved_to_branch_id" TEXT;
