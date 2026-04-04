-- Step 1: Nullify orphaned order_id references
UPDATE "inventory_movements"
SET "order_id" = NULL
WHERE "order_id" IS NOT NULL
  AND "order_id" NOT IN (SELECT "id" FROM "orders");

-- Step 2: Nullify orphaned order_item_id references
UPDATE "inventory_movements"
SET "order_item_id" = NULL
WHERE "order_item_id" IS NOT NULL
  AND "order_item_id" NOT IN (SELECT "id" FROM "order_items");

-- Step 3: Nullify orphaned order_refund_id references
UPDATE "inventory_movements"
SET "order_refund_id" = NULL
WHERE "order_refund_id" IS NOT NULL
  AND "order_refund_id" NOT IN (SELECT "id" FROM "order_refunds");


