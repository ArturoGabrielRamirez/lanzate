/**
 * Find User POS Stores Data Function
 *
 * Pure database operation to retrieve stores accessible by a user —
 * either as owner or as an active employee — with POS-related fields
 * for the POS UI.
 *
 * @param userId - The ID of the user whose stores to retrieve
 * @returns Array of store records with posSettings
 */
import { prisma } from '@/lib/prisma'

export async function findUserPosStoresData(userId: string) {
  const stores = await prisma.store.findMany({
    where: {
      OR: [
        { ownerId: userId },
        { employees: { some: { userId, is_active: true } } },
      ],
    },
    select: {
      id: true,
      name: true,
      subdomain: true,
      logoUrl: true,
      taxRate: true,
      posSettings: {
        select: {
          defaultFulfillmentType: true,
          defaultCheckoutMode: true,
          depositDefaultPercent: true,
          quoteDefaultExpirationDays: true,
          showProductCost: true,
          roundTotals: true,
          notesRequirement: true,
          customerRequirement: true,
        },
      },
    },
  })

  return stores
}
