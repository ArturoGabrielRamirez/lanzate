'use server'

/**
 * Get Storefront Order Tracking Action
 *
 * Public server action (no requireAuth) that returns buyer-safe order data.
 * Called both at initial page render (server) and by the polling client component.
 *
 * Payment method details are included only when:
 *   - paymentStatus is UNPAID
 *   - the method is not MERCADOPAGO (MP orders use the Bricks webhook flow)
 */

import * as yup from 'yup'

import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { formatError } from '@/features/global/utils/format-response'
import type { OrderTrackingData } from '@/features/storefront/types/tracking.types'
import { prisma } from '@/lib/prisma'

const getStorefrontOrderTrackingSchema = yup.object({
  orderId: yup.string().required(),
})

export async function getStorefrontOrderTrackingAction(input: {
  orderId: string
}): Promise<ServerResponse<OrderTrackingData>> {
  return actionWrapper(async () => {
    const validated = await getStorefrontOrderTrackingSchema.validate(input, { abortEarly: false })

    const order = await prisma.order.findUnique({
      where: { id: validated.orderId },
      include: {
        branch: { select: { id: true, name: true, phone: true, paymentMethods: true } },
        items: {
          select: {
            productNameSnapshot: true,
            quantity: true,
            unitPrice: true,
            lineTotal: true,
          },
        },
        events: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            type: true,
            createdAt: true,
            message: true,
            from: true,
            to: true,
          },
        },
        fulfillments: {
          take: 1,
          orderBy: { createdAt: 'asc' },
          select: { type: true },
        },
        payments: {
          where: { status: { in: ['CAPTURED', 'AUTHORIZED'] } },
          select: { method: true, status: true, amount: true, paidAt: true },
          orderBy: { paidAt: 'asc' },
        },
      },
    })

    if (!order) {
      return formatError('Order not found')
    }

    // Include payment instructions only for UNPAID, non-MP orders
    const shouldIncludePaymentMethod =
      order.paymentStatus === 'UNPAID' &&
      order.branch.paymentMethods.length > 0

    let paymentMethod: OrderTrackingData['paymentMethod'] = null

    if (shouldIncludePaymentMethod) {
      // Find the first non-MP, storefront-enabled payment method for the branch
      const method = order.branch.paymentMethods.find(
        (pm) => pm.method !== 'MERCADOPAGO' && pm.showInStorefront && pm.isEnabled
      )

      if (method) {
        paymentMethod = {
          type: method.method,
          label: method.label,
          alias: method.alias,
          cbu: method.cbu,
          bank: method.bank,
          accountHolder: method.accountHolder,
          qrImageUrl: method.qrImageUrl,
          aliasMp: method.aliasMp,
        }
      }
    }

    const trackingData: OrderTrackingData = {
      orderId: order.id,
      saleNumber: order.saleNumber,
      lifecycleStatus: order.lifecycleStatus,
      paymentStatus: order.paymentStatus,
      fulfillmentType: order.fulfillments[0]?.type ?? null,
      branchName: order.branch.name,
      branchPhone: order.branch.phone ?? null,
      currency: order.currency,
      total: order.total.toNumber(),
      items: order.items.map((item) => ({
        productName: item.productNameSnapshot,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toNumber(),
        lineTotal: item.lineTotal.toNumber(),
      })),
      events: order.events.map((event) => ({
        id: event.id,
        eventType: event.type,
        createdAt: event.createdAt.toISOString(),
        note: event.message ?? undefined,
        from: (event.from as Record<string, unknown>) ?? null,
        to: (event.to as Record<string, unknown>) ?? null,
      })),
      payments: order.payments.map((p) => ({
        method: p.method,
        status: p.status,
        amount: p.amount.toNumber(),
        paidAt: p.paidAt?.toISOString() ?? null,
      })),
      paymentMethod,
    }

    return formatSuccess('success.orderTracking.fetched', trackingData)
  })
}
