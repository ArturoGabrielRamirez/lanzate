'use server'

import { Preference } from 'mercadopago'

import { getMercadoPagoConfig } from '@/features/billing/utils/mercadopagoConfig'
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

  const preferenceClient = new Preference(getMercadoPagoConfig())

  const notificationUrl = process.env.MP_ORDERS_WEBHOOK_URL ?? undefined

  const preference = await preferenceClient.create({
    body: {
      items: [
        {
          id: order.id,
          title: `${order.store.name} - Order #${String(order.saleNumber).padStart(4, '0')}`,
          quantity: 1,
          unit_price: Number(order.total.toNumber()),
          currency_id: order.currency,
        },
      ],
      external_reference: order.id,
      notification_url: notificationUrl,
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
    currency: order.currency,
    mpPreferenceId,
    mpExternalReference: order.id,
    checkoutUrl,
  })

  return { checkoutUrl, orderPaymentId: payment.id, mpPreferenceId }
}
