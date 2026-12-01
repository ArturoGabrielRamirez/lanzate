import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * Lock Product For Expiry Activation Data
 *
 * Step 2 of the activation with initial lots, after the branches: the product row FOR NO KEY UPDATE, the
 * same lock `updateFullProductData` takes. It serializes two activations (the second reads
 * `tracksExpiry = true`) and product edits or deletes, without making sales wait (their foreign keys ask
 * for KEY SHARE). `store_id` is in the WHERE so a product of another store reads as not found.
 * Returns null when there is no such product in the store.
 */
export async function lockProductForExpiryActivationData(
  tx: PrismaTransactionClient,
  productId: string,
  storeId: string,
): Promise<{ deletedAt: Date | null; tracksExpiry: boolean } | null> {
  const [row] = await tx.$queryRaw<{ deleted_at: Date | null; tracks_expiry: boolean }[]>(Prisma.sql`
    SELECT deleted_at, tracks_expiry FROM products WHERE id = ${productId} AND store_id = ${storeId} FOR NO KEY UPDATE
  `);
  return row ? { deletedAt: row.deleted_at, tracksExpiry: row.tracks_expiry } : null;
}
