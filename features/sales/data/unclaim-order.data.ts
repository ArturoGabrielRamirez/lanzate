import { prisma } from '@/lib/prisma'

/**
 * Reset the ownership of a single order back to anonymous (userId = null).
 *
 * The storeId scope guarantees a store admin can only unclaim orders that
 * belong to their own store, preventing cross-store tampering.
 *
 * @param orderId - The ID of the order to unclaim
 * @param storeId - The store's ID (scoping guard)
 * @returns The updated order record
 */
export async function unclaimOrderData(orderId: string, storeId: string) {
  return prisma.order.update({
    where: { id: orderId, storeId },
    data: { userId: null },
  })
}
