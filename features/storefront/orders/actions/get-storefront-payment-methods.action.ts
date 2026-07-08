'use server'

/**
 * Get Storefront Payment Methods Action
 *
 * Public server action (no requireAuth) that returns the enabled payment methods
 * for a given branch that are visible in the storefront.
 *
 * Filters: showInStorefront = true AND isEnabled = true.
 * Used by the checkout form to populate the payment method section.
 */

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { getStorefrontPaymentMethodsSchema } from '@/features/storefront/orders/schemas/get-storefront-payment-methods.schema'
import type { StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types'
import { prisma } from '@/lib/prisma'

export async function getStorefrontPaymentMethodsAction(input: {
  branchId: string
}): Promise<ServerResponse<StorefrontPaymentMethod[]>> {
  return actionWrapper(async () => {
    const validated = await getStorefrontPaymentMethodsSchema.validate(input, { abortEarly: false })

    const methods = await prisma.branchPaymentMethod.findMany({
      where: {
        branchId: validated.branchId,
        showInStorefront: true,
        isEnabled: true,
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        method: true,
        label: true,
        surchargeType: true,
        surchargeValue: true,
      },
    })

    const result: StorefrontPaymentMethod[] = methods.map((m) => ({
      id: m.id,
      type: m.method,
      label: m.label,
      surchargeType: m.surchargeType,
      surchargeValue: m.surchargeValue.toNumber(),
    }))

    return formatSuccess('success.paymentMethods.fetched', result)
  })
}
