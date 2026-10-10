-- Baseline migration — captures schema changes that were already applied
-- directly to the database (likely via `prisma db push`) by commit ccb211fb
-- ("employee permissions UI, CARGA_ERRONEA expiry, promotions delegation")
-- without ever generating a migration file. This file documents that state
-- in the migration history; it is applied via `prisma migrate resolve
-- --applied` (recorded, not executed) because the database already has it.

-- AlterEnum
ALTER TYPE "BatchAdjustmentType" ADD VALUE 'CARGA_ERRONEA';

-- AlterTable
ALTER TABLE "store_employees" ADD COLUMN "can_manage_promotions" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "store_invitations" ADD COLUMN "can_manage_promotions" BOOLEAN NOT NULL DEFAULT false;
