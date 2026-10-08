-- Migration: add_product_expiry_batches
-- Adds product expiry batch tracking, adjustment workflow, and alert threshold.

-- ─── Enums ────────────────────────────────────────────────────────────────────

CREATE TYPE "BatchAdjustmentType" AS ENUM ('PERDIDA_TOTAL', 'RECLAMO_PROVEEDOR', 'RENOVADO');
CREATE TYPE "BatchAdjustmentStatus" AS ENUM ('PENDING', 'APPROVED');
CREATE TYPE "BatchHoldStatus" AS ENUM ('PENDING_CREDIT');

-- ─── Product model extension ──────────────────────────────────────────────────

ALTER TABLE "products"
  ADD COLUMN "tracks_expiry" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "expiry_alert_days_override" INTEGER;

-- ─── StoreAlertSettings extension ────────────────────────────────────────────

ALTER TABLE "store_alert_settings"
  ADD COLUMN "expiry_alert_days_threshold" INTEGER NOT NULL DEFAULT 7;

-- ─── ProductBatch table ───────────────────────────────────────────────────────

CREATE TABLE "product_batches" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "variant_id" TEXT,
    "branch_id" TEXT NOT NULL,
    "batch_code" TEXT,
    "quantity" INTEGER NOT NULL,
    "hold_status" "BatchHoldStatus",
    "expiry_date" TIMESTAMP(3) NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_batches_pkey" PRIMARY KEY ("id")
);

-- ─── BatchAdjustment table ────────────────────────────────────────────────────

CREATE TABLE "batch_adjustments" (
    "id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "type" "BatchAdjustmentType" NOT NULL,
    "status" "BatchAdjustmentStatus" NOT NULL DEFAULT 'PENDING',
    "reported_by_id" TEXT NOT NULL,
    "approved_by_id" TEXT,
    "reason" TEXT NOT NULL,
    "cost_amount" DECIMAL(10,2),
    "new_batch_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMP(3),

    CONSTRAINT "batch_adjustments_pkey" PRIMARY KEY ("id")
);

-- ─── Indexes: product_batches ─────────────────────────────────────────────────

CREATE INDEX "product_batches_store_id_idx" ON "product_batches"("store_id");
CREATE INDEX "product_batches_product_id_idx" ON "product_batches"("product_id");
CREATE INDEX "product_batches_variant_id_idx" ON "product_batches"("variant_id");
CREATE INDEX "product_batches_branch_id_idx" ON "product_batches"("branch_id");
CREATE INDEX "product_batches_expiry_date_idx" ON "product_batches"("expiry_date");

-- ─── Indexes: batch_adjustments ──────────────────────────────────────────────

CREATE INDEX "batch_adjustments_batch_id_idx" ON "batch_adjustments"("batch_id");
CREATE INDEX "batch_adjustments_reported_by_id_idx" ON "batch_adjustments"("reported_by_id");
CREATE INDEX "batch_adjustments_status_idx" ON "batch_adjustments"("status");

-- ─── Foreign Keys: product_batches ───────────────────────────────────────────

ALTER TABLE "product_batches"
  ADD CONSTRAINT "product_batches_store_id_fkey"
    FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "product_batches"
  ADD CONSTRAINT "product_batches_product_id_fkey"
    FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "product_batches"
  ADD CONSTRAINT "product_batches_variant_id_fkey"
    FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "product_batches"
  ADD CONSTRAINT "product_batches_branch_id_fkey"
    FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─── Foreign Keys: batch_adjustments ─────────────────────────────────────────

ALTER TABLE "batch_adjustments"
  ADD CONSTRAINT "batch_adjustments_batch_id_fkey"
    FOREIGN KEY ("batch_id") REFERENCES "product_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "batch_adjustments"
  ADD CONSTRAINT "batch_adjustments_new_batch_id_fkey"
    FOREIGN KEY ("new_batch_id") REFERENCES "product_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "batch_adjustments"
  ADD CONSTRAINT "batch_adjustments_reported_by_id_fkey"
    FOREIGN KEY ("reported_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "batch_adjustments"
  ADD CONSTRAINT "batch_adjustments_approved_by_id_fkey"
    FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
