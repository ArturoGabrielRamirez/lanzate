import { prisma } from '@/lib/prisma'

/**
 * Get POS Branch Delivery Rates Data
 *
 * Delivery flat rate and free-shipping threshold of an active branch of the
 * store, as numbers. Returns null when the branch is not an active branch of
 * the store. Used by the cart preview (the sale transaction reads the same
 * columns from its FOR KEY SHARE branch lock).
 */
export async function getPosBranchDeliveryRatesData(
  branchId: string,
  storeId: string,
): Promise<{ deliveryFlatRate: number | null; deliveryFreeAbove: number | null } | null> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, storeId, deletedAt: null },
    select: { deliveryFlatRate: true, deliveryFreeAbove: true },
  })
  if (!branch) return null

  return {
    deliveryFlatRate: branch.deliveryFlatRate?.toNumber() ?? null,
    deliveryFreeAbove: branch.deliveryFreeAbove?.toNumber() ?? null,
  }
}
