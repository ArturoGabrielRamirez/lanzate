-- Data fix: backfill variant_id on product_batches rows that were created
-- before the dialog bug was fixed in feature/product-expiry-polish.
--
-- Context: the "Agregar lote" dialog was not passing variantId, so batches
-- created before v0.66.0 have variant_id = NULL. The POS FIFO deductor skips
-- batches without a variantId, causing stock drift over time.
--
-- Resolution: assign the oldest variant of the product to each orphaned batch.
-- For single-variant products (the common case) this is always correct.
-- Multi-variant products with expiry tracking are rare and also correct since
-- the batch has no way to be linked to any specific variant retrospectively.
--
-- Safe to run multiple times: WHERE clause ensures only NULL rows are touched.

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
