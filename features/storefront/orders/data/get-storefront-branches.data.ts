import { getAvailableQuantityData } from '@/features/storefront/orders/data/get-available-quantity.data'
import type { BranchCartItem, StorefrontBranch } from '@/features/storefront/types/storefront-branches.types'
import { prisma } from '@/lib/prisma'

export async function getStorefrontBranchesData(
  storeId: string,
  cartItems: BranchCartItem[]
): Promise<StorefrontBranch[]> {
  const branches = await prisma.branch.findMany({
    // A branch takes orders by pickup or delivery; one with neither (blocked by the branch form since M25) isn't offered
    where: { storeId, deletedAt: null, OR: [{ supportsPickup: true }, { supportsDelivery: true }] },
    orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      name: true,
      supportsPickup: true,
      supportsDelivery: true,
      deliveryFlatRate: true,
      deliveryFreeAbove: true,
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

      return {
        branchId: branch.id,
        name: branch.name,
        fulfillmentTypes,
        disabled,
        disabledReason,
        deliveryFlatRate: branch.deliveryFlatRate ? Number(branch.deliveryFlatRate) : null,
        deliveryFreeAbove: branch.deliveryFreeAbove ? Number(branch.deliveryFreeAbove) : null,
      }
    })
  )
}
