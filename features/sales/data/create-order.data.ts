import { type Order, type OrderLifecycleStatus } from '@prisma/client'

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
 * customerUserId is set to storeCustomerId when present, otherwise null.
 * createdByUserId is always the logged-in cashier (userId).
 */
export async function createOrderData(input: CreateOrderDataInput): Promise<Order> {
  const { tx, userId, orderInput, saleNumber, subtotal, discountTotal, taxTotal, shippingTotal, total, placedAt } = input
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
      userId,
      storeId,
      branchId,
      channel: 'POS',
      saleNumber,
      clientReferenceId,
      posDeviceId,
      createdByUserId: userId,
      customerUserId: null,           // anonymous by default — no customerUser FK yet
      storeCustomerId: storeCustomerId ?? null,
      customerName,
      customerEmail,
      customerPhone,
      currency: 'ARS',
      subtotal,
      discountTotal,
      taxTotal,
      shippingTotal,
      total,
      lifecycleStatus,
      paymentStatus: 'UNPAID',
      placedAt,
      createdAt: placedAt,
      quoteExpiresAt: quoteExpiresAt ? new Date(quoteExpiresAt) : null,
      notes: notes ?? null,
    },
  })
}
