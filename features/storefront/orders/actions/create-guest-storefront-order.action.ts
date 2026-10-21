'use server'

/**
 * Create Guest Storefront Order Action
 *
 * Public server action (no requireAuth) for anonymous/guest checkout.
 * Validates input with checkoutGuestOrderSchema, then delegates to the
 * existing createStorefrontOrderService with userId = null.
 *
 * The clientReferenceId (UUID v4 generated in the browser) enables idempotency
 * on network retries — re-submitting with the same ID returns the original order.
 */

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import { GUEST_ORDER_SUCCESS_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { checkoutGuestOrderSchema } from '@/features/storefront/orders/schemas/checkout-guest-order.schema'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import type { StorefrontFulfillmentInput } from '@/features/storefront/orders/types/create-storefront-order.types'

export async function createGuestStorefrontOrderAction(
  input: unknown
): Promise<ServerResponse<{ orderId: string }>> {
  return actionWrapper(async () => {
    const validated = await checkoutGuestOrderSchema.validate(input, { abortEarly: false })

    // Build fulfillment input matching the typed union
    let fulfillment: StorefrontFulfillmentInput
    if (validated.fulfillment.type === 'DELIVERY') {
      fulfillment = {
        type: 'DELIVERY',
        address: (validated.fulfillment.address ?? {}) as Record<string, unknown>,
        deliveryNotes: validated.fulfillment.deliveryNotes,
      }
    } else {
      fulfillment = {
        type: 'PICKUP',
        pickupNotes: validated.fulfillment.pickupNotes,
      }
    }

    const result = await createStorefrontOrderService(null, {
      storeId: validated.storeId,
      branchId: validated.branchId,
      items: validated.items as Array<{ variantId: string; productId: string; quantity: number }>,
      fulfillment,
      customerName: validated.customerName,
      customerEmail: validated.customerEmail,
      customerPhone: validated.customerPhone,
      clientReferenceId: validated.clientReferenceId,
    })

    fireNotification({
      storeId: validated.storeId,
      type: 'ORDER_RECEIVED',
      payload: {
        orderId: result.orderId,
        orderNumber: String(result.saleNumber),
        channel: 'GUEST',
        total: result.total,
      },
      permission: 'can_update_orders',
    })

    return formatSuccess(GUEST_ORDER_SUCCESS_MESSAGES.GUEST_ORDER_CREATED, { orderId: result.orderId })
  })
}
