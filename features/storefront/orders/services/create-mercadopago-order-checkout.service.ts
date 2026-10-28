'use server'

import { Preference } from 'mercadopago'

import { resolveSellerCheckoutCredentialsService } from '@/features/marketplace/services/resolve-seller-checkout-credentials.service'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { createMpOrderPaymentData } from '@/features/storefront/orders/data/create-mp-order-payment.data'
import { findOrderForCheckoutData } from '@/features/storefront/orders/data/find-order-for-checkout.data'
import { findPendingMpOrderPaymentData } from '@/features/storefront/orders/data/find-pending-mp-order-payment.data'
import type { CreateMercadoPagoOrderCheckoutResult } from '@/features/storefront/orders/types/create-mercadopago-order-checkout.types'

export type { CreateMercadoPagoOrderCheckoutResult }

export async function createMercadoPagoOrderCheckoutService(
  orderId: string,
  userId: string
): Promise<CreateMercadoPagoOrderCheckoutResult> {
  const order = await findOrderForCheckoutData(orderId, userId)

  if (!order) {
    throw new Error('Order not found')
  }

  // Idempotency: return existing pending payment if already created
  const existingPayment = await findPendingMpOrderPaymentData(order.id)

  if (existingPayment?.mpPreferenceId) {
    const storedUrl = (existingPayment.metadata as Record<string, string> | null)?.checkoutUrl
    if (storedUrl) {
      return {
        checkoutUrl: storedUrl,
        orderPaymentId: existingPayment.id,
        mpPreferenceId: existingPayment.mpPreferenceId,
      }
    }
    // No URL stored (partial failure on prior call) — fall through to create new preference
  }

  // Split payments: use the seller's own connected account so the money settles
  // directly to the store, with marketplace_fee deducted for Lanzate.
  const orderTotal = Number(order.total.toNumber())
  const { accessToken, marketplaceFee } = await resolveSellerCheckoutCredentialsService(
    order.storeId,
    order.store.ownerId,
    orderTotal,
  )

  const preferenceClient = new Preference(getMercadoPagoConfigForToken(accessToken))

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
  const checkoutUrl =
    (preference.init_point as string | undefined) ??
    (preference.sandbox_init_point as string | undefined)

  if (!mpPreferenceId || !checkoutUrl) {
    throw new Error('Failed to create MercadoPago checkout')
  }

  const payment = await createMpOrderPaymentData({
    orderId: order.id,
    amount: order.total,
    surchargeAmount: order.surchargeTotal,
    currency: order.currency,
    mpPreferenceId,
    mpExternalReference: order.id,
    checkoutUrl,
  })

  return { checkoutUrl, orderPaymentId: payment.id, mpPreferenceId }
}
