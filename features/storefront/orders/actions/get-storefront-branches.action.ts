'use server'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getStorefrontBranchesData } from '@/features/storefront/orders/data/get-storefront-branches.data'
import { getStorefrontBranchesSchema } from '@/features/storefront/orders/schemas/get-storefront-branches.schema'
import type { StorefrontBranch } from '@/features/storefront/types/storefront-branches.types'

export async function getStorefrontBranchesAction(input: {
  storeId: string
  cartItems: Array<{ variantId: string; quantity: number }>
}): Promise<ServerResponse<StorefrontBranch[]>> {
  return actionWrapper(async () => {
    const validated = await getStorefrontBranchesSchema.validate(input, { abortEarly: false })
    const result = await getStorefrontBranchesData(validated.storeId, validated.cartItems ?? [])
    return formatSuccess('success.branches.fetched', result)
  })
}
