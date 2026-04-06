/**
 * Update Store Media Data Function
 *
 * Pure database operation to update the logo and/or cover image
 * of a store by its ID.
 *
 * @param storeId - The ID of the store to update
 * @param input - Fields to update (logoUrl and/or coverImage)
 * @returns The updated store record
 */
import { prisma } from '@/lib/prisma';

import type { Store } from '@prisma/client';

export interface UpdateStoreMediaInput {
  logoUrl?: string | null;
  coverImage?: string | null;
}

export async function updateStoreMediaData(
  storeId: string,
  input: UpdateStoreMediaInput
): Promise<Store> {
  return prisma.store.update({
    where: { id: storeId },
    data: input,
  });
}
