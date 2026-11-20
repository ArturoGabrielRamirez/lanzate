-- CreateEnum
CREATE TYPE "CashRegisterMode" AS ENUM ('DISABLED', 'OPTIONAL', 'REQUIRED');

-- CreateEnum
CREATE TYPE "CashShiftStatus" AS ENUM ('OPEN', 'CLOSED', 'CONFLICT');

-- CreateEnum
CREATE TYPE "CashShiftCloseKind" AS ENUM ('COUNTED', 'AUTO_EMPLOYEE_DEACTIVATED', 'AUTO_PERMISSION_REMOVED', 'AUTO_STORE_CLOSED');

-- CreateEnum
CREATE TYPE "CashMovementType" AS ENUM ('INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "CashMovementCategory" AS ENUM ('SUPPLIER_PAYMENT', 'STORE_EXPENSE', 'SALARY_ADVANCE', 'OWNER_WITHDRAWAL', 'CLOSING_WITHDRAWAL', 'OTHER_EXPENSE', 'CHANGE_FUND', 'OWNER_CONTRIBUTION', 'SUPPLIER_REFUND', 'OTHER_INCOME');

-- CreateEnum
CREATE TYPE "CashShiftAdjustmentKind" AS ENUM ('PAYMENT_METHOD_CHANGED', 'PAYMENT_VOIDED', 'LATE_OFFLINE_SALE', 'MP_REVERSAL', 'MOVEMENT_VOIDED');

-- CreateEnum
CREATE TYPE "SupplierPaymentStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RefundCashSource" AS ENUM ('CASH_DRAWER', 'OUTSIDE_DRAWER');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'CASH_REGISTER_ALERT';

-- AlterTable
ALTER TABLE "order_payments" ADD COLUMN     "cash_shift_id" TEXT;

-- AlterTable
ALTER TABLE "order_refunds" ADD COLUMN     "cash_shift_id" TEXT,
ADD COLUMN     "cash_source" "RefundCashSource";

-- AlterTable
ALTER TABLE "store_employees" ADD COLUMN     "can_operate_cash_register" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "can_record_cash_movements" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "can_supervise_cash_registers" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "store_invitations" ADD COLUMN     "can_operate_cash_register" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "can_record_cash_movements" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "can_supervise_cash_registers" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "store_cash_settings" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "mode" "CashRegisterMode" NOT NULL DEFAULT 'DISABLED',
    "close_tolerance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "blind_close" BOOLEAN NOT NULL DEFAULT true,
    "large_expense_threshold" DECIMAL(14,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_cash_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_registers" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "last_closed_cash" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_registers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_shifts" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "register_id" TEXT NOT NULL,
    "status" "CashShiftStatus" NOT NULL DEFAULT 'OPEN',
    "opened_by_user_id" TEXT NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "opening_expected_cash" DECIMAL(14,2) NOT NULL,
    "opening_counted_cash" DECIMAL(14,2) NOT NULL,
    "opening_difference_reason" TEXT,
    "previous_shift_id" TEXT,
    "revealed_counted_cash" DECIMAL(14,2),
    "expected_revealed_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "closed_by_user_id" TEXT,
    "close_kind" "CashShiftCloseKind",
    "closing_expected_cash" DECIMAL(14,2),
    "closing_counted_cash" DECIMAL(14,2),
    "closing_difference" DECIMAL(14,2),
    "closing_difference_reason" TEXT,
    "closing_withdrawal" DECIMAL(14,2),
    "left_in_register" DECIMAL(14,2),
    "client_reference_id" TEXT,
    "stale_alerted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_shift_method_totals" (
    "id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "method" "OrderPaymentMethod" NOT NULL,
    "custom_key" TEXT,
    "method_label" TEXT,
    "mp_verified" BOOLEAN NOT NULL DEFAULT false,
    "collected" DECIMAL(14,2) NOT NULL,
    "refunded" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "movements_net" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "expected" DECIMAL(14,2) NOT NULL,
    "declared" DECIMAL(14,2),

    CONSTRAINT "cash_shift_method_totals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_shift_adjustments" (
    "id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "kind" "CashShiftAdjustmentKind" NOT NULL,
    "method" "OrderPaymentMethod" NOT NULL,
    "custom_key" TEXT,
    "method_label" TEXT,
    "amount" DECIMAL(14,2) NOT NULL,
    "order_id" TEXT,
    "order_payment_id" TEXT,
    "order_refund_id" TEXT,
    "cash_movement_id" TEXT,
    "actor_user_id" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cash_shift_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_shift_count_corrections" (
    "id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "previous_counted_cash" DECIMAL(14,2),
    "corrected_counted_cash" DECIMAL(14,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "corrected_by_user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cash_shift_count_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_movements" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "register_id" TEXT NOT NULL,
    "shift_id" TEXT,
    "type" "CashMovementType" NOT NULL,
    "category" "CashMovementCategory" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "supplier_name" TEXT,
    "supplier_payment_id" TEXT,
    "created_by_user_id" TEXT NOT NULL,
    "recorded_after_reveal" BOOLEAN NOT NULL DEFAULT false,
    "voided_at" TIMESTAMP(3),
    "voided_by_user_id" TEXT,
    "void_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cash_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_supplier_payments" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "register_id" TEXT NOT NULL,
    "supplier_name" TEXT NOT NULL,
    "assigned_amount" DECIMAL(14,2) NOT NULL,
    "note" TEXT,
    "status" "SupplierPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "created_by_user_id" TEXT NOT NULL,
    "resolved_at" TIMESTAMP(3),
    "resolved_by_user_id" TEXT,
    "paid_amount" DECIMAL(14,2),
    "cancel_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_supplier_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_expenses" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "category" "CashMovementCategory" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "description" TEXT,
    "receipt_url" TEXT,
    "spent_at" TIMESTAMP(3) NOT NULL,
    "created_by_user_id" TEXT NOT NULL,
    "voided_at" TIMESTAMP(3),
    "voided_by_user_id" TEXT,
    "void_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "store_cash_settings_store_id_key" ON "store_cash_settings"("store_id");

-- CreateIndex
CREATE INDEX "cash_registers_store_id_idx" ON "cash_registers"("store_id");

-- CreateIndex
CREATE INDEX "cash_registers_branch_id_deleted_at_idx" ON "cash_registers"("branch_id", "deleted_at");

-- CreateIndex
CREATE INDEX "cash_shifts_register_id_status_idx" ON "cash_shifts"("register_id", "status");

-- CreateIndex
CREATE INDEX "cash_shifts_store_id_status_idx" ON "cash_shifts"("store_id", "status");

-- CreateIndex
CREATE INDEX "cash_shifts_store_id_opened_by_user_id_status_idx" ON "cash_shifts"("store_id", "opened_by_user_id", "status");

-- CreateIndex
CREATE INDEX "cash_shifts_store_id_closed_at_idx" ON "cash_shifts"("store_id", "closed_at");

-- CreateIndex
CREATE UNIQUE INDEX "cash_shifts_store_id_client_reference_id_key" ON "cash_shifts"("store_id", "client_reference_id");

-- CreateIndex
CREATE INDEX "cash_shift_method_totals_shift_id_idx" ON "cash_shift_method_totals"("shift_id");

-- CreateIndex
CREATE UNIQUE INDEX "cash_shift_adjustments_order_refund_id_key" ON "cash_shift_adjustments"("order_refund_id");

-- CreateIndex
CREATE INDEX "cash_shift_adjustments_shift_id_idx" ON "cash_shift_adjustments"("shift_id");

-- CreateIndex
CREATE INDEX "cash_shift_adjustments_group_id_idx" ON "cash_shift_adjustments"("group_id");

-- CreateIndex
CREATE INDEX "cash_shift_count_corrections_shift_id_idx" ON "cash_shift_count_corrections"("shift_id");

-- CreateIndex
CREATE UNIQUE INDEX "cash_movements_supplier_payment_id_key" ON "cash_movements"("supplier_payment_id");

-- CreateIndex
CREATE INDEX "cash_movements_shift_id_idx" ON "cash_movements"("shift_id");

-- CreateIndex
CREATE INDEX "cash_movements_register_id_created_at_idx" ON "cash_movements"("register_id", "created_at");

-- CreateIndex
CREATE INDEX "cash_movements_store_id_created_at_idx" ON "cash_movements"("store_id", "created_at");

-- CreateIndex
CREATE INDEX "cash_movements_store_id_supplier_name_idx" ON "cash_movements"("store_id", "supplier_name");

-- CreateIndex
CREATE INDEX "cash_supplier_payments_register_id_status_idx" ON "cash_supplier_payments"("register_id", "status");

-- CreateIndex
CREATE INDEX "cash_supplier_payments_store_id_status_idx" ON "cash_supplier_payments"("store_id", "status");

-- CreateIndex
CREATE INDEX "store_expenses_store_id_spent_at_idx" ON "store_expenses"("store_id", "spent_at");

-- CreateIndex
CREATE INDEX "order_payments_cash_shift_id_idx" ON "order_payments"("cash_shift_id");

-- CreateIndex
CREATE INDEX "order_refunds_cash_shift_id_idx" ON "order_refunds"("cash_shift_id");

-- AddForeignKey
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_cash_shift_id_fkey" FOREIGN KEY ("cash_shift_id") REFERENCES "cash_shifts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_refunds" ADD CONSTRAINT "order_refunds_cash_shift_id_fkey" FOREIGN KEY ("cash_shift_id") REFERENCES "cash_shifts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_cash_settings" ADD CONSTRAINT "store_cash_settings_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_registers" ADD CONSTRAINT "cash_registers_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_registers" ADD CONSTRAINT "cash_registers_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_shifts" ADD CONSTRAINT "cash_shifts_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_shifts" ADD CONSTRAINT "cash_shifts_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_shifts" ADD CONSTRAINT "cash_shifts_register_id_fkey" FOREIGN KEY ("register_id") REFERENCES "cash_registers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_shift_method_totals" ADD CONSTRAINT "cash_shift_method_totals_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "cash_shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_shift_adjustments" ADD CONSTRAINT "cash_shift_adjustments_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "cash_shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_shift_count_corrections" ADD CONSTRAINT "cash_shift_count_corrections_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "cash_shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_register_id_fkey" FOREIGN KEY ("register_id") REFERENCES "cash_registers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "cash_shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_supplier_payment_id_fkey" FOREIGN KEY ("supplier_payment_id") REFERENCES "cash_supplier_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_supplier_payments" ADD CONSTRAINT "cash_supplier_payments_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_supplier_payments" ADD CONSTRAINT "cash_supplier_payments_register_id_fkey" FOREIGN KEY ("register_id") REFERENCES "cash_registers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_expenses" ADD CONSTRAINT "store_expenses_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_expenses" ADD CONSTRAINT "store_expenses_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Added by hand (agent-os/specs/2026-11-10-cajas/spec.md §3.4 and §3.6): what
-- Prisma can't express. The services check all of this first and return a
-- clear error; these are the last line of defense.
-- ---------------------------------------------------------------------------

-- One open shift per register, and one open shift per person per store (§3)
CREATE UNIQUE INDEX "cash_shifts_one_open_per_register_idx" ON "cash_shifts"("register_id") WHERE "status" = 'OPEN';
CREATE UNIQUE INDEX "cash_shifts_one_open_per_user_idx" ON "cash_shifts"("store_id", "opened_by_user_id") WHERE "status" = 'OPEN';

-- Register names unique per branch among the active ones
CREATE UNIQUE INDEX "cash_registers_name_per_branch_idx" ON "cash_registers"("branch_id", lower("name")) WHERE "deleted_at" IS NULL;

-- Movements: amount always positive; categories per type are checked in the service
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_amount_positive" CHECK ("amount" > 0);

-- A movement without a shift is only "Retirar efectivo" or "Aportar efectivo" on a free register (spec 4.17)
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_shift_or_between_shifts" CHECK ("shift_id" IS NOT NULL OR "category" IN ('OWNER_WITHDRAWAL', 'OWNER_CONTRIBUTION'));

-- Backfill: one "Caja principal" for every active branch that has no register yet
INSERT INTO "cash_registers" ("id", "store_id", "branch_id", "name", "last_closed_cash", "created_at", "updated_at")
SELECT gen_random_uuid()::text, b."store_id", b."id", 'Caja principal', 0, now(), now()
FROM "branches" b
WHERE b."deleted_at" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "cash_registers" r WHERE r."branch_id" = b."id");
