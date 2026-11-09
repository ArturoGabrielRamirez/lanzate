-- Data migration (no schema change): an archived variant keeps no stock.
-- Plan: agent-os/audits/sales-bajo-archived-variant-stock.md
--
-- A variant with sales is archived (deleted_at) instead of deleted. Until now
-- its stock rows kept their units: nobody could sell them (the variant isn't in
-- the POS or the store), yet they counted in the branch's stock. From now on
-- archiving takes them to 0 with a MANUAL_ADJUSTMENT (reason VARIANT_ARCHIVED).
--
-- For every variant already archived:
--   1. one MANUAL_ADJUSTMENT (reason VARIANT_ARCHIVED, no user) per stock row
--      holding units, taking it to 0 — same metadata the app writes;
--   2. its stock rows are deleted.
--
-- Idempotent: a second run finds no stock rows under archived variants, so it
-- writes nothing. No temporary table: the subquery is repeated, because Prisma
-- doesn't guarantee the migration runs in a single transaction.

-- 1. The adjustment of every row that still holds units
INSERT INTO inventory_movements (id, branch_id, variant_id, type, "quantityDelta", created_by_user_id, created_at, metadata)
SELECT
  gen_random_uuid()::text,
  vi.branch_id,
  vi.variant_id,
  'MANUAL_ADJUSTMENT'::"InventoryMovementType",
  -vi.quantity,
  NULL,
  now(),
  jsonb_build_object('reason', 'VARIANT_ARCHIVED', 'previousQuantity', vi.quantity, 'newQuantity', 0)
FROM variant_inventory vi
WHERE vi.variant_id IN (SELECT pv.id FROM product_variants pv WHERE pv.deleted_at IS NOT NULL)
  AND vi.quantity <> 0;

-- 2. Their stock rows go
DELETE FROM variant_inventory
WHERE variant_id IN (SELECT pv.id FROM product_variants pv WHERE pv.deleted_at IS NOT NULL);
