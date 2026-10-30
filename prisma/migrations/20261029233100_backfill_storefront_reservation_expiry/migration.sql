-- Block 3: online reservations that existed before reservations had a
-- deadline get 48 hours from deploy, so nothing is cancelled the moment the
-- expiry job starts. POS señas (channel POS) keep NULL: they never expire.
UPDATE "inventory_reservations" AS r
SET "expires_at" = NOW() + INTERVAL '48 hours'
FROM "orders" AS o
WHERE r."order_id" = o."id"
  AND o."channel" = 'STOREFRONT'
  AND r."status" = 'ACTIVE'
  AND r."expires_at" IS NULL;
