import { prisma } from '@/lib/prisma'

/**
 * Get Last Sale Number Data
 *
 * Returns the next sale number for a given store.
 * Finds the highest existing Order.saleNumber for the store and adds 1.
 * Returns 1 if the store has no orders yet.
 *
 * @param storeId - The ID of the store
 * @returns Next sale number to use
 */
export async function getLastSaleNumberData(storeId: string): Promise<number> {
  const last = await prisma.order.findFirst({
    where: { storeId },
    orderBy: { saleNumber: 'desc' },
    select: { saleNumber: true },
  })

  return (last?.saleNumber ?? 0) + 1
}
