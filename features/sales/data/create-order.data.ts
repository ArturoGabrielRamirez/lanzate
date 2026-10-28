import { type Order, type OrderLifecycleStatus, type Prisma } from '@prisma/client'

import type { CreateOrderDataInput } from '@/features/sales/types/order-creation.types'

/**
 * Create Order Data
 *
 * Creates only the Order record. All financial totals must be pre-calculated
 * by the caller (service layer, via computeOrderTotals) so that
 * subtotal − discountTotal + taxTotal + shippingTotal = total.
 * Does not touch stock or payments.
 *
 * placedAt/createdAt take the moment the sale happened (the offline moment for
 * queued sales) so lists and analytics place it where it really occurred.
 *
 * Who the order belongs to depends on the channel (point 12):
 * - POS: userId = createdByUserId = the cashier; customerUserId null (the
 *   customer, if any, is storeCustomerId).
 * - STOREFRONT: userId = customerUserId = the buyer (null for guests);
 *   createdByUserId null — nobody from the store created it.
 */
export async function createOrderData(input: CreateOrderDataInput): Promise<Order> {
  const { tx, actor, orderInput, saleNumber, subtotal, discountTotal, taxTotal, shippingTotal, surchargeTotal, total, placedAt, selectedPaymentMethod } = input
  const isPos = actor.channel === 'POS'
  const {
    storeId,
    branchId,
    clientReferenceId,
    posDeviceId,
    storeCustomerId,
    customerName,
    customerEmail,
    customerPhone,
    checkoutMode,
    quoteExpiresAt,
    notes,
  } = orderInput

  // QUOTE gets its own lifecycle status. All other modes start as OPEN —
  // PAID transitions to COMPLETED later via maybeCompleteOrderLifecycle (inside addOrderPaymentData).
  const lifecycleStatusMap: Record<string, OrderLifecycleStatus> = {
    PAID: 'OPEN',
    UNPAID: 'OPEN',
    RESERVED: 'OPEN',
    PREORDER: 'OPEN',
    QUOTE: 'QUOTE',
  }
  const lifecycleStatus = lifecycleStatusMap[checkoutMode ?? 'PAID'] ?? 'OPEN'

  return tx.order.create({
    data: {
      userId: actor.actorUserId,
      storeId,
      branchId,
      channel: actor.channel,
      saleNumber,
      clientReferenceId: clientReferenceId ?? null,
      posDeviceId,
      createdByUserId: isPos ? actor.actorUserId : null,
      customerUserId: isPos ? null : actor.actorUserId,
      storeCustomerId: storeCustomerId ?? null,
      customerName,
      customerEmail,
      customerPhone,
      currency: 'ARS',
      subtotal,
      discountTotal,
      taxTotal,
      shippingTotal,
      surchargeTotal,
      total,
      ...(selectedPaymentMethod ? { selectedPaymentMethod: selectedPaymentMethod as unknown as Prisma.InputJsonObject } : {}),
      lifecycleStatus,
      paymentStatus: 'UNPAID',
      placedAt,
      createdAt: placedAt,
      quoteExpiresAt: quoteExpiresAt ? new Date(quoteExpiresAt) : null,
      notes: notes ?? null,
    },
  })
}
