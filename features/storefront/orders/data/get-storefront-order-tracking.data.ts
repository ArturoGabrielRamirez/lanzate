import { RESERVATION_EXPIRED_REASON } from '@/features/sales/constants/reservation-expiry.constants'
import { getOrderReservationDeadlineData } from '@/features/sales/data/get-order-reservation-deadline.data'
import type { SelectedPaymentMethodSnapshot } from '@/features/sales/types/order-creation.types'
import { getLineCampaigns } from '@/features/sales/utils/line-campaigns'
import { buildReceiptLines } from '@/features/sales/utils/receipt-lines'
import { buildOrderDownloads } from '@/features/storefront/orders/utils/build-order-downloads'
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
      paidTotal: true,
      selectedPaymentMethod: true,
      cancellation: { select: { reasonCode: true } },
      userId: true,
      customerEmail: true,
      branch: { select: { id: true, name: true, phone: true, paymentMethods: true } },
      items: {
        select: {
          id: true,
          productNameSnapshot: true,
          variantNameSnapshot: true,
          isDigitalSnapshot: true,
          fulfillmentId: true,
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
      // Every fulfillment: a mixed order has a pickup/delivery and a digital one (fase 6)
      fulfillments: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          type: true,
          digitalStatus: true,
          digitalGrants: { select: { orderItemId: true, token: true, revokedAt: true } },
        },
      },
      payments: {
        where: { status: { in: ['CAPTURED', 'AUTHORIZED'] } },
        select: { method: true, methodLabel: true, status: true, amount: true, paidAt: true },
        orderBy: { paidAt: 'asc' },
      },
    },
  })

  if (!order) return null

  const selected = order.selectedPaymentMethod as SelectedPaymentMethodSnapshot | null
  const balanceDue = Math.max(0, Math.round((order.total.toNumber() - order.paidTotal.toNumber()) * 100) / 100)
  const deadline = order.lifecycleStatus === 'OPEN' ? await getOrderReservationDeadlineData(order.id) : null

  let paymentMethod: OrderTrackingData['paymentMethod'] = null

  // Instructions for the method the buyer chose (M18) — not the branch's first
  // one. Orders from before the choice was saved only get instructions when
  // the branch has a single non-Mercado Pago method, so they're never wrong.
  if (order.paymentStatus === 'UNPAID' && selected?.method !== 'MERCADOPAGO') {
    const candidates = order.branch.paymentMethods.filter(
      (pm) => pm.method !== 'MERCADOPAGO' && pm.showInStorefront && pm.isEnabled
    )
    // The chosen method may belong to the main branch ("same methods for every branch")
    const method = selected
      ? candidates.find((pm) => pm.id === selected.branchPaymentMethodId) ??
        (await prisma.branchPaymentMethod.findUnique({ where: { id: selected.branchPaymentMethodId } })) ??
        undefined
      : candidates.length === 1 ? candidates[0] : undefined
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
    // The pickup or delivery; null for an all-digital order (its lines are in `downloads`)
    fulfillmentType: order.fulfillments.find((f) => f.type !== 'DIGITAL')?.type ?? null,
    downloads: buildOrderDownloads(order.items, order.fulfillments, subdomain),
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
    balanceDue,
    canPayWithMercadoPago:
      order.lifecycleStatus === 'OPEN' && balanceDue > 0 && selected?.method === 'MERCADOPAGO' && !deadline?.expired,
    // "Reservado hasta…" while it holds stock; "Venció sin pago" once the job cancelled it (block 3)
    reservationExpiresAt: balanceDue > 0 && deadline?.expiresAt && !deadline.expired ? deadline.expiresAt.toISOString() : null,
    expiredUnpaid: order.lifecycleStatus === 'CANCELLED' && order.cancellation?.reasonCode === RESERVATION_EXPIRED_REASON,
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
      // Name of a custom "Otro" method (sales-bajo-custom-method-surcharge.md)
      methodLabel: p.methodLabel,
      status: p.status,
      amount: p.amount.toNumber(),
      paidAt: p.paidAt?.toISOString() ?? null,
    })),
    paymentMethod,
  }
}
