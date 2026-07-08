import { getAvailableQuantityData } from '@/features/storefront/orders/data/get-available-quantity.data'
import type { StorefrontBranch } from '@/features/storefront/types/storefront-branches.types'
import { prisma } from '@/lib/prisma'

export async function getStorefrontBranchesData(
  storeId: string,
  cartItems: Array<{ variantId: string; quantity: number }>
): Promise<StorefrontBranch[]> {
  const branches = await prisma.branch.findMany({
    where: { storeId },
    orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      name: true,
      supportsPickup: true,
      supportsDelivery: true,
    },
  })

  return Promise.all(
    branches.map(async (branch) => {
      const fulfillmentTypes: Array<'PICKUP' | 'DELIVERY'> = []
      if (branch.supportsPickup) fulfillmentTypes.push('PICKUP')
      if (branch.supportsDelivery) fulfillmentTypes.push('DELIVERY')

      let disabled = false
      let disabledReason: string | undefined

      for (const cartItem of cartItems) {
        const available = await getAvailableQuantityData(cartItem.variantId, branch.id)
        if (available < cartItem.quantity) {
          disabled = true
          disabledReason = 'Insufficient stock at this branch for one or more items'
          break
        }
      }

      return { branchId: branch.id, name: branch.name, fulfillmentTypes, disabled, disabledReason }
    })
  )
}
