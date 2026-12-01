import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * Lock Product Variants Data
 *
 * Step 3 of the activation with initial lots: every variant of the product (archived ones too) in id order,
 * FOR KEY SHARE, read in the same query. An archive in progress (variant FOR UPDATE) goes first or makes
 * this wait, and then the row reads as archived; once this returns, the lots to insert can't lose their
 * variant (`ProductBatch.variant` is SET NULL).
 */
export async function lockProductVariantsData(
  tx: PrismaTransactionClient,
  productId: string,
): Promise<{ id: string; deletedAt: Date | null; trackInventory: boolean }[]> {
  const rows = await tx.$queryRaw<{ id: string; deleted_at: Date | null; track_inventory: boolean }[]>(Prisma.sql`
    SELECT id, deleted_at, track_inventory FROM product_variants WHERE product_id = ${productId} ORDER BY id FOR KEY SHARE
  `);
  return rows.map((row) => ({ id: row.id, deletedAt: row.deleted_at, trackInventory: row.track_inventory }));
}
