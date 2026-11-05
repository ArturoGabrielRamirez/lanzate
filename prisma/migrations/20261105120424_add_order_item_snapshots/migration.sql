-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "cost_snapshot" DECIMAL(10,2),
ADD COLUMN     "cost_snapshot_is_estimate" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sale_event_ids_snapshot" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "tax_rate_snapshot" DECIMAL(5,2),
ADD COLUMN     "variant_name_snapshot" TEXT;
