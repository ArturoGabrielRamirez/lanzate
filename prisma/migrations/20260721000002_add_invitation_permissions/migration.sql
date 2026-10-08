-- AlterTable: add permission columns to store_invitations
-- These are set by the owner at invite time and applied when the invitation is accepted.
ALTER TABLE "store_invitations"
  ADD COLUMN "can_create_orders"    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "can_update_orders"    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "can_create_products"  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "can_update_products"  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "can_manage_stock"     BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "can_process_refunds"  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "can_view_reports"     BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "can_manage_employees" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "can_manage_branches"  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "can_manage_store"     BOOLEAN NOT NULL DEFAULT false;
