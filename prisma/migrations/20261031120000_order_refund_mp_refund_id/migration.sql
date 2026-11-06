-- AlterTable
ALTER TABLE "order_refunds" ADD COLUMN "idempotency_key" TEXT,
ADD COLUMN "mp_refund_id" TEXT;

-- Backfill: MercadoPago's refund id lived only in metadata. Copied once per
-- id (the oldest row keeps it) so the unique index below can't fail.
UPDATE "order_refunds" r
SET "mp_refund_id" = r."metadata"->>'mpRefundId'
FROM (
  SELECT DISTINCT ON ("metadata"->>'mpRefundId') "id"
  FROM "order_refunds"
  WHERE COALESCE("metadata"->>'mpRefundId', '') <> ''
  ORDER BY "metadata"->>'mpRefundId', "created_at"
) first_row
WHERE r."id" = first_row."id";

-- CreateIndex
CREATE UNIQUE INDEX "order_refunds_mp_refund_id_key" ON "order_refunds"("mp_refund_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_refunds_idempotency_key_key" ON "order_refunds"("idempotency_key");
