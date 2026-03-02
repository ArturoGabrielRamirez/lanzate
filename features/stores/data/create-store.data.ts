/**
 * Create Store Data Function
 *
 * Pure database operation to insert a new store record.
 * Does NOT contain business logic - only database interaction.
 *
 * @param input - Store creation input (name, description, subdomain)
 * @param userId - The ID of the user who will own this store
 * @returns The created store record
 *
 * @example
 * const store = await createStoreData({
 *   name: 'My Store',
 *   description: 'A great store',
 *   subdomain: 'my-store'
 * }, 'user-id-123');
 */
import { prisma } from '@/lib/prisma';

import type { CreateStoreDataInput } from '@/features/stores/types/data';
import type { Prisma, Store } from '@prisma/client';

export async function createStoreData(
  input: CreateStoreDataInput,
  userId: string,
  tx?: Prisma.TransactionClient
): Promise<Store> {
  const client = tx || prisma;
  const store = await client.store.create({
    data: {
      ...input,
      ownerId: userId,
    },
  });

  return store;
}
