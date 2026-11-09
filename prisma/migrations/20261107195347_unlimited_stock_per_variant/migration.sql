-- Data migration (no schema change): "Stock ilimitado" lives on each variant.
-- Plan: agent-os/audits/sales-bajo-restock-untracked.md
--
-- Until now a simple product's "Stock ilimitado" switch (and "Digital") turned
-- off products.track_inventory and left the variant's stock rows in place,
-- while a variant's switch turned off product_variants.track_inventory and
-- cleared its rows. From now on it is always the variant's flag, and going
-- unlimited always clears the rows with a MANUAL_ADJUSTMENT.
--
-- For every product still unlimited on the product itself, and for any
-- unlimited variant that kept rows:
--   1. one MANUAL_ADJUSTMENT (reason UNLIMITED_STOCK, no user) per stock row
--      holding units, taking it to 0 — same metadata the app writes;
--   2. those stock rows are deleted;
--   3. all the product's variants become unlimited (nothing changes for sales:
--      they already were, through the product);
--   4. the product goes back to tracked.
--
-- Idempotent: a second run finds no product with track_inventory = false and
-- no rows under unlimited variants, so it writes nothing.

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
  jsonb_build_object('reason', 'UNLIMITED_STOCK', 'previousQuantity', vi.quantity, 'newQuantity', 0)
FROM variant_inventory vi
-- Variants whose stock is not counted (steps 1-2 run before the flags change)
WHERE vi.variant_id IN (
  SELECT pv.id
  FROM product_variants pv
  JOIN products p ON p.id = pv.product_id
  WHERE p.track_inventory = false OR pv.track_inventory = false
)
  AND vi.quantity <> 0;

-- 2. Their stock rows go
DELETE FROM variant_inventory
WHERE variant_id IN (
  SELECT pv.id
  FROM product_variants pv
  JOIN products p ON p.id = pv.product_id
  WHERE p.track_inventory = false OR pv.track_inventory = false
);

-- 3. The product's "unlimited" moves onto all its variants
UPDATE product_variants pv
SET track_inventory = false, updated_at = now()
FROM products p
WHERE p.id = pv.product_id
  AND p.track_inventory = false
  AND pv.track_inventory = true;

-- 4. The product is always tracked from now on
UPDATE products
SET track_inventory = true, updated_at = now()
WHERE track_inventory = false;
