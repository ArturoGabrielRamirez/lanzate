/**
 * Update Store Basic Info Data
 *
 * Writes the name and description of a store. The write re-asserts `deletedAt: null`
 * (via updateMany) so an edit that races with the store closure cannot touch a closed
 * store: if no row matched, it throws CLOSED. Same pattern as delete-store.data.ts.
 */

import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { prisma } from '@/lib/prisma';

export async function updateStoreBasicInfoData(
  storeId: string,
  data: { name: string; description: string | null },
): Promise<void> {
  const { count } = await prisma.store.updateMany({
    where: { id: storeId, deletedAt: null },
    data: { name: data.name, description: data.description },
  });

  if (count === 0) {
    throw new Error(STORE_ERROR_MESSAGES.CLOSED);
  }
}
