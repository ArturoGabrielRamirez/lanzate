import { prisma } from '@/lib/prisma'

/**
 * Get Last Sale Number Data
 *
 * Returns the next sale number for a given store, for display only (the POS
 * shows it before charging). Finds the highest existing Order.saleNumber for
 * the store and adds 1; returns 1 if the store has no orders yet.
 *
 * A sale never uses this number: another till may take it first. The real
 * one is taken inside the sale's transaction (getNextSaleNumberData, M31).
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
