-- Data migration: create one StoreAttributeDefinition per (store, normalized
-- attribute name) group among EXISTING ProductAttribute rows, then link every
-- row to its definition. Idempotent (safe to re-run): the INSERT skips
-- conflicts on the unique (store_id, normalized_name) key, and the UPDATE
-- only touches rows where definition_id is still NULL.

WITH ranked AS (
  SELECT
    p.store_id AS store_id,
    pa.name AS name,
    lower(trim(pa.name)) AS normalized_name,
    pa.type AS type,
    ROW_NUMBER() OVER (
      PARTITION BY p.store_id, lower(trim(pa.name))
      ORDER BY pa.created_at ASC, pa.id ASC
    ) AS rn
  FROM product_attributes pa
  JOIN products p ON p.id = pa.product_id
)
INSERT INTO store_attribute_definitions (id, store_id, name, normalized_name, type, created_at, updated_at)
SELECT
  gen_random_uuid()::text,
  store_id,
  trim(name),
  normalized_name,
  type,
  now(),
  now()
FROM ranked
WHERE rn = 1
ON CONFLICT (store_id, normalized_name) DO NOTHING;

UPDATE product_attributes pa
SET definition_id = sad.id
FROM products p, store_attribute_definitions sad
WHERE pa.product_id = p.id
  AND sad.store_id = p.store_id
  AND sad.normalized_name = lower(trim(pa.name))
  AND pa.definition_id IS NULL;
