import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * Set Product Tracks Expiry Data
 *
 * Turns `tracksExpiry` on (step 9 of the activation with initial lots). The product row is already held
 * FOR NO KEY UPDATE by that transaction (`lockProductForExpiryActivationData`).
 */
export async function setProductTracksExpiryData(
  tx: PrismaTransactionClient,
  productId: string,
  storeId: string,
): Promise<void> {
  await tx.product.update({ where: { id: productId, storeId }, data: { tracksExpiry: true } });
}
