-- AlterTable
ALTER TABLE "branch_payment_methods" ADD COLUMN     "account_holder" TEXT,
ADD COLUMN     "alias" TEXT,
ADD COLUMN     "alias_mp" TEXT,
ADD COLUMN     "bank" TEXT,
ADD COLUMN     "cbu" TEXT,
ADD COLUMN     "cuit" TEXT,
ADD COLUMN     "internal_note" TEXT,
ADD COLUMN     "payment_link" TEXT;
