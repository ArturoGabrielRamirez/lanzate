'use server'

/**
 * Create Guest Storefront Order Action
 *
 * Public server action (no requireAuth) for anonymous/guest checkout.
 * Validates input with checkoutGuestOrderSchema, then delegates to the
 * existing createStorefrontOrderService with userId = null.
 *
 * The checkout picks this action when there was no session as the page
 * opened, or after the buyer chose "Seguir como invitado" because their
 * session closed. If the buyer signed in since (another tab), the order goes
 * to that account, like the signed-in action would do. If reading the
 * session fails, it stays a guest order: never break the public checkout.
 *
 * The clientReferenceId (UUID v4 generated in the browser) enables idempotency
 * on network retries — re-submitting with the same ID returns the original order.
 */

import { checkBotId } from 'botid/server'

import { getUserBySupabaseId } from '@/features/auth/data/getUserBySupabaseId.data'
import { getAuthUser } from '@/features/auth/utils/getAuthUser'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { GUEST_ORDER_ERROR_MESSAGES, GUEST_ORDER_SUCCESS_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { checkoutGuestOrderSchema } from '@/features/storefront/orders/schemas/checkout-guest-order.schema'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { sendOrderConfirmationEmailService } from '@/features/storefront/orders/services/send-order-confirmation-email.service'
import type {
  CreateStorefrontOrderResult,
  StorefrontFulfillmentInput,
  StorefrontOrderItemInput,
} from '@/features/storefront/orders/types/create-storefront-order.types'
import { getClientIpHash } from '@/features/storefront/orders/utils/client-ip-hash'

export async function createGuestStorefrontOrderAction(
  input: unknown
): Promise<ServerResponse<{ orderId: string }>> {
  return actionWrapper(async () => {
    // Invisible bot check (block 3): a guest checkout is public, so bots could
    // place orders that hold the store's stock. Always human under `next dev`.
    const verification = await checkBotId()
    if (verification.isBot) return formatError(GUEST_ORDER_ERROR_MESSAGES.BOT_DETECTED)

    const validated = await checkoutGuestOrderSchema.validate(input, { abortEarly: false, stripUnknown: true })

    // Build fulfillment input matching the typed union — none for an
    // all-digital cart: the server decides the fulfillments (fase 2)
    let fulfillment: StorefrontFulfillmentInput | undefined
    if (!validated.fulfillment) {
      fulfillment = undefined
    } else if (validated.fulfillment.type === 'DELIVERY') {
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

    // Signed in since the page opened (another tab): the order is theirs
    const userId = await findSessionUserId()

    let result: CreateStorefrontOrderResult
    try {
      result = await createStorefrontOrderService(userId, {
        storeId: validated.storeId,
        branchId: validated.branchId,
        items: validated.items as StorefrontOrderItemInput[],
        fulfillment,
        customerName: validated.customerName,
        customerEmail: validated.customerEmail,
        customerPhone: validated.customerPhone,
        clientReferenceId: validated.clientReferenceId,
        expectedTotal: validated.expectedTotal,
        expectedSurchargeTotal: validated.expectedSurchargeTotal,
        paymentMethodId: validated.paymentMethodId,
      }, { clientIpHash: await getClientIpHash() })
    } catch (error) {
      // Price changed / below minimum — return the message with its values
      if (error instanceof PosOrderError) return formatError(error.message, error.messageValues)
      throw error
    }

    // A retry with the same clientReferenceId got the existing order back: the
    // store already heard about it (M30)
    if (!result.replayed) {
      fireNotification({
        storeId: validated.storeId,
        type: 'ORDER_RECEIVED',
        payload: {
          orderId: result.orderId,
          orderNumber: String(result.saleNumber),
          channel: userId ? 'STOREFRONT' : 'GUEST',
          total: result.total,
        },
        permission: 'can_update_orders',
        ...(userId ? { excludeUserId: userId } : {}),
      })
    
      // The buyer's copy of the order: the only way a guest can find it again
      await sendOrderConfirmationEmailService(result.orderId)
    }

    return formatSuccess(GUEST_ORDER_SUCCESS_MESSAGES.GUEST_ORDER_CREATED, { orderId: result.orderId })
  })
}

/** The session's user id, or null without a session or when it can't be read. */
async function findSessionUserId(): Promise<string | null> {
  try {
    const authUser = await getAuthUser()
    if (!authUser) return null
    return (await getUserBySupabaseId(authUser.id)).id
  } catch {
    return null
  }
}
