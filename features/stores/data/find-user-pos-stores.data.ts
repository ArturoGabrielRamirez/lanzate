/**
 * Find User POS Stores Data Function
 *
 * Pure database operation to retrieve stores owned by a user
 * with POS-related fields for the POS UI.
 *
 * @param userId - The ID of the user whose stores to retrieve
 * @returns Array of store records with posSettings
 */
import { prisma } from '@/lib/prisma'

export async function findUserPosStoresData(userId: string) {
  const stores = await prisma.store.findMany({
    where: {
      deletedAt: null,
      OR: [
        { ownerId: userId },
        {
          employees: {
            some: {
              userId,
              is_active: true,
              can_create_orders: true,
            },
          },
        },
      ],
    },
    select: {
      id: true,
      name: true,
      subdomain: true,
      ownerId: true,
      logoUrl: true,
      taxRate: true,
      posSettings: {
        select: {
          defaultFulfillmentType: true,
          defaultCheckoutMode: true,
          depositDefaultPercent: true,
          showProductCost: true,
          notesRequirement: true,
          customerRequirement: true,
        },
      },
      owner: {
        select: {
          subscription: { select: { accountType: true } },
        },
      },
      mpConnection: { select: { status: true } },
    },
    // A fixed order: the selector lists them like this, and with nothing
    // remembered the POS opens on the first one (pickPosStore)
    orderBy: { name: 'asc' },
  })

  return stores
}