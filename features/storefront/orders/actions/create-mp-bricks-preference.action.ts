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

import { getMercadoPagoConfig } from '@/features/billing/utils/mercadopagoConfig'
import { createMpOrderPaymentData } from '@/features/storefront/orders/data/create-mp-order-payment.data'
import { findPendingMpOrderPaymentData } from '@/features/storefront/orders/data/find-pending-mp-order-payment.data'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { formatError } from '@/features/global/utils/format-response'
import { createMpBricksPreferenceSchema } from '@/features/storefront/orders/schemas/create-mp-bricks-preference.schema'
import { prisma } from '@/lib/prisma'

export async function createMpBricksPreferenceAction(input: {
  orderId: string
}): Promise<ServerResponse<{ preferenceId: string; orderPaymentId: string }>> {
  return actionWrapper(async () => {
    const validated = await createMpBricksPreferenceSchema.validate(input, { abortEarly: false })

    // Find the order — guest orders have no userId constraint
    const order = await prisma.order.findUnique({
      where: { id: validated.orderId },
      include: { store: { select: { name: true } } },
    })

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

    if (!mpPreferenceId) {
      return formatError(GUEST_ORDER_ERROR_MESSAGES.MP_PREFERENCE_FAILED)
    }

    // Persist the payment record for idempotency and webhook tracking.
    // checkoutUrl is not needed for Bricks but the data function requires it;
    // pass empty string since Bricks handles the payment UI inline.
    const payment = await createMpOrderPaymentData({
      orderId: order.id,
      amount: order.total,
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
