-- Add custom_key column to support multiple custom (OTHER) payment methods per branch
ALTER TABLE "branch_payment_methods" ADD COLUMN "custom_key" TEXT;

-- Drop old unique index (branchId, method)
DROP INDEX "branch_payment_methods_branch_id_method_key";

-- Add new unique index (branchId, method, customKey) — allows multiple OTHER entries with different customKey
CREATE UNIQUE INDEX "branch_payment_methods_branch_id_method_custom_key_key" ON "branch_payment_methods"("branch_id", "method", "custom_key");
