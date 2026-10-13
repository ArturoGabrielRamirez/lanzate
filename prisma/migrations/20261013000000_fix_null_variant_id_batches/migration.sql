-- Data fix: backfill variant_id on product_batches rows where it is NULL.
--
-- These rows were created before the dialog fix that wired variantId into
-- createBatchService. The POS FIFO deductor skips them (variant_id IS NULL →
-- continue), so stock tracked via expiry was not being deducted from these
-- batches during sales, causing drift between ProductBatch and VariantInventory.
--
-- Strategy: assign the oldest variant (by created_at) of the product — which
-- for single-variant products is the only variant, and for multi-variant
-- products is the safest default (matches what the form defaulted to before
-- the fix). Only affects batches whose product has tracksExpiry = true.
--
-- Safe to run multiple times (WHERE variant_id IS NULL is idempotent).

UPDATE product_batches pb
SET variant_id = (
  SELECT pv.id
  FROM product_variants pv
  WHERE pv.product_id = pb.product_id
  ORDER BY pv.created_at ASC
  LIMIT 1
)
WHERE pb.variant_id IS NULL
  AND EXISTS (
    SELECT 1 FROM products p
    WHERE p.id = pb.product_id
      AND p.tracks_expiry = true
  );
