import type { PosBranch } from '@/features/sales/types/pos.types'
import { prisma } from '@/lib/prisma'

/**
 * Get POS Store Branches Data
 *
 * The store's active branches as the POS needs them: five columns that are already a
 * `PosBranch` (no phone, address or delivery rates, and no `Decimal` to convert).
 * Same filter and order as getStoreBranchesData (not archived, oldest first).
 */
export async function getPosStoreBranchesData(storeId: string): Promise<PosBranch[]> {
  return prisma.branch.findMany({
    where: { storeId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, isMain: true, supportsDelivery: true, supportsPickup: true },
  })
}
