import { prisma } from '@/lib/prisma'

/**
 * Get Last Sale Number Data
 *
 * Returns the next sale number for a given store.
 * Finds the highest existing sale number for the store and adds 1.
 * Returns 1 if the store has no sales yet.
 *
 * @param storeId - The ID of the store
 * @returns Next sale number to use
 */
export async function getLastSaleNumberData(storeId: string): Promise<number> {
  const last = await prisma.sale.findFirst({
    where: { storeId },
    orderBy: { number: 'desc' },
    select: { number: true },
  })

  return (last?.number ?? 0) + 1
}
