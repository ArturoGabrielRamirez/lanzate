'use server'

/**
 * Create MP Bricks Preference Action
 *
 * Public server action (no requireAuth) that creates a MercadoPago preference
 * for the Bricks embedded payment widget.
 *
 * Returns preferenceId (not checkoutUrl) for use with @mercadopago/sdk-react.
 * Idempotent: if a PENDING OrderPayment with mpPreferenceId already exists for
 * the order, the existing preferenceId is returned without creating a new one.
 */

import { Preference } from 'mercadopago'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess, formatError } from '@/features/global/utils/format-response'
import { resolveSellerCheckoutCredentialsService } from '@/features/marketplace/services/resolve-seller-checkout-credentials.service'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { createMpOrderPaymentData } from '@/features/storefront/orders/data/create-mp-order-payment.data'
import { findOrderForMpBricksData } from '@/features/storefront/orders/data/find-order-for-mp-bricks.data'
import { findPendingMpOrderPaymentData } from '@/features/storefront/orders/data/find-pending-mp-order-payment.data'
import { createMpBricksPreferenceSchema } from '@/features/storefront/orders/schemas/create-mp-bricks-preference.schema'

export async function createMpBricksPreferenceAction(input: {
  orderId: string
}): Promise<ServerResponse<{ preferenceId: string; orderPaymentId: string }>> {
  return actionWrapper(async () => {
    const validated = await createMpBricksPreferenceSchema.validate(input, { abortEarly: false })

    const order = await findOrderForMpBricksData(validated.orderId)

    if (!order) {
      return formatError(GUEST_ORDER_ERROR_MESSAGES.BRANCH_NOT_FOUND)
    }

    // Idempotency: return existing preference if already created
    const existingPayment = await findPendingMpOrderPaymentData(order.id)
    if (existingPayment?.mpPreferenceId) {
      return formatSuccess('success.mpBricks.preferenceRetrieved', {
        preferenceId: existingPayment.mpPreferenceId,
        orderPaymentId: existingPayment.id,
      })
    }

    // Split payments: the preference is created with the SELLER's own
    // connected MercadoPago account, not a platform-wide token — the money
    // settles directly to the store, minus marketplace_fee. Throws
    // NOT_CONNECTED if the store hasn't connected (shouldn't normally
    // happen, since getStorefrontPaymentMethodsData already hides
    // MercadoPago as an option for unconnected stores — this is defense
    // in depth, not the primary gate).
    const orderTotal = Number(order.total.toNumber())
    let sellerAccessToken: string
    let marketplaceFee: number
    try {
      const credentials = await resolveSellerCheckoutCredentialsService(order.storeId, order.store.ownerId, orderTotal)
      sellerAccessToken = credentials.accessToken
      marketplaceFee = credentials.marketplaceFee
    } catch {
      return formatError(GUEST_ORDER_ERROR_MESSAGES.MP_PREFERENCE_FAILED)
    }

    const preferenceClient = new Preference(getMercadoPagoConfigForToken(sellerAccessToken))
    const notificationUrl = process.env.MP_WEBHOOK_URL ?? undefined

    const preference = await preferenceClient.create({
      body: {
        items: [
          {
            id: order.id,
            title: `${order.store.name} - Order #${String(order.saleNumber).padStart(4, '0')}`,
            quantity: 1,
            unit_price: orderTotal,
            currency_id: order.currency,
          },
        ],
        external_reference: order.id,
        notification_url: notificationUrl,
        marketplace_fee: marketplaceFee,
      },
    })

    const mpPreferenceId = String(preference.id ?? '')

    if (!mpPreferenceId) {
      return formatError(GUEST_ORDER_ERROR_MESSAGES.MP_PREFERENCE_FAILED)
    }

    // Persist the payment record for idempotency and webhook tracking.
    // checkoutUrl is not needed for Bricks but the data function requires it;
    // pass empty string since Bricks handles the payment UI inline.
    const payment = await createMpOrderPaymentData({
      orderId: order.id,
      amount: order.total,
      surchargeAmount: order.surchargeTotal,
      currency: order.currency,
      mpPreferenceId,
      mpExternalReference: order.id,
      checkoutUrl: '',
    })

    return formatSuccess('success.mpBricks.preferenceCreated', {
      preferenceId: mpPreferenceId,
      orderPaymentId: payment.id,
    })
  })
}
