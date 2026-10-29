import { getLineCampaigns } from '@/features/sales/utils/line-campaigns'
import { buildReceiptLines } from '@/features/sales/utils/receipt-lines'
import type { OrderTrackingData } from '@/features/storefront/types/tracking.types'
import { BUYER_VISIBLE_EVENT_TYPES, pickBuyerEventState } from '@/features/storefront/utils/buyer-order-events'
import { prisma } from '@/lib/prisma'

/**
 * The buyer's view of an online order. The page is public (the link is the
 * key), so it only finds online orders of the store in the URL and never
 * sends internal data: no user id, no email, no free-text notes.
 */
export async function getStorefrontOrderTrackingData(
  orderId: string,
  subdomain: string
): Promise<OrderTrackingData | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, channel: 'STOREFRONT', store: { subdomain } },
    select: {
      id: true,
      saleNumber: true,
      lifecycleStatus: true,
      paymentStatus: true,
      currency: true,
      subtotal: true,
      discountTotal: true,
      taxTotal: true,
      shippingTotal: true,
      surchargeTotal: true,
      total: true,
      userId: true,
      customerEmail: true,
      branch: { select: { id: true, name: true, phone: true, paymentMethods: true } },
      items: {
        select: {
          id: true,
          productNameSnapshot: true,
          quantity: true,
          unitPrice: true,
          lineDiscount: true,
          lineTotal: true,
        },
      },
      events: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, type: true, createdAt: true, from: true, to: true, metadata: true },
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

  if (!order) return null

  const shouldIncludePaymentMethod =
    order.paymentStatus === 'UNPAID' && order.branch.paymentMethods.length > 0

  let paymentMethod: OrderTrackingData['paymentMethod'] = null

  if (shouldIncludePaymentMethod) {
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

  const receipt = buildReceiptLines(
    {
      items: order.items.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toNumber(),
        lineDiscount: item.lineDiscount.toNumber(),
        lineTotal: item.lineTotal.toNumber(),
      })),
      subtotal: order.subtotal.toNumber(),
      discountTotal: order.discountTotal.toNumber(),
      taxTotal: order.taxTotal.toNumber(),
      shippingTotal: order.shippingTotal.toNumber(),
      surchargeTotal: order.surchargeTotal.toNumber(),
      total: order.total.toNumber(),
    },
    getLineCampaigns(order.events),
  )

  return {
    orderId: order.id,
    saleNumber: order.saleNumber,
    lifecycleStatus: order.lifecycleStatus,
    paymentStatus: order.paymentStatus,
    fulfillmentType: order.fulfillments[0]?.type ?? null,
    branchName: order.branch.name,
    branchPhone: order.branch.phone ?? null,
    currency: order.currency,
    subtotal: order.subtotal.toNumber(),
    discountTotal: order.discountTotal.toNumber(),
    taxTotal: order.taxTotal.toNumber(),
    shippingTotal: order.shippingTotal.toNumber(),
    surchargeTotal: order.surchargeTotal.toNumber(),
    total: order.total.toNumber(),
    canClaimAccount: order.userId === null && Boolean(order.customerEmail),
    // Same lines as the receipt: list price per line + discount (and campaign) below.
    // Campaign names are resolved here so the buyer never receives event metadata.
    items: receipt.lines.map((line, index) => ({
      productName: order.items[index].productNameSnapshot,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineGross: line.lineGross,
      lineDiscount: line.lineDiscount,
      lineTotal: line.lineNet,
      campaignName: line.campaignName,
    })),
    // Campaign names above still come from every event; only buyer-facing
    // types reach the timeline, with just the state keys it reads.
    events: order.events
      .filter((event) => (BUYER_VISIBLE_EVENT_TYPES as readonly string[]).includes(event.type))
      .map((event) => ({
        id: event.id,
        eventType: event.type,
        createdAt: event.createdAt.toISOString(),
        from: pickBuyerEventState(event.from),
        to: pickBuyerEventState(event.to),
      })),
    payments: order.payments.map((p) => ({
      method: p.method,
      status: p.status,
      amount: p.amount.toNumber(),
      paidAt: p.paidAt?.toISOString() ?? null,
    })),
    paymentMethod,
  }
}
