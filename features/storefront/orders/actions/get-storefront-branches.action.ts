'use server'

/**
 * Get Storefront Branches Action
 *
 * Public server action (no requireAuth) that returns the available branches
 * for a store, annotated with whether each branch can fulfil the current cart.
 *
 * A branch is marked disabled when any cart item exceeds the available stock
 * at that branch (checked via getAvailableQuantityData).
 */

import * as yup from 'yup'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getAvailableQuantityData } from '@/features/storefront/orders/data/get-available-quantity.data'
import type { StorefrontBranch } from '@/features/storefront/types/storefront-branches.types'
import { prisma } from '@/lib/prisma'

const getStorefrontBranchesSchema = yup.object({
  storeId: yup.string().required(),
  cartItems: yup
    .array()
    .of(
      yup.object({
        variantId: yup.string().required(),
        quantity: yup.number().required().integer().min(1),
      })
    )
    .required(),
})

export async function getStorefrontBranchesAction(input: {
  storeId: string
  cartItems: Array<{ variantId: string; quantity: number }>
}): Promise<ServerResponse<StorefrontBranch[]>> {
  return actionWrapper(async () => {
    const validated = await getStorefrontBranchesSchema.validate(input, { abortEarly: false })

    const branches = await prisma.branch.findMany({
      where: { storeId: validated.storeId },
      orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        name: true,
        supportsPickup: true,
        supportsDelivery: true,
      },
    })

    const cartItems = validated.cartItems ?? []

    const result: StorefrontBranch[] = await Promise.all(
      branches.map(async (branch) => {
        // Build fulfillment types from branch capabilities
        const fulfillmentTypes: Array<'PICKUP' | 'DELIVERY'> = []
        if (branch.supportsPickup) fulfillmentTypes.push('PICKUP')
        if (branch.supportsDelivery) fulfillmentTypes.push('DELIVERY')

        // Check stock availability for each cart item at this branch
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
        }
      })
    )

    return formatSuccess('success.branches.fetched', result)
  })
}
