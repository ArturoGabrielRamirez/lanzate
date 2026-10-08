import { type Order, type OrderLifecycleStatus, Prisma } from '@prisma/client'

import type { CreateOrderDataInput } from '@/features/sales/types/order-creation.types'

const { Decimal } = Prisma

/**
 * Create Order Data
 *
 * Creates only the Order record. All financial totals must be pre-calculated
 * by the caller (service layer). Does not touch stock or payments.
 *
 * customerUserId is set to storeCustomerId when present, otherwise null.
 * createdByUserId is always the logged-in cashier (userId).
 */
export async function createOrderData(input: CreateOrderDataInput): Promise<Order> {
  const { tx, userId, orderInput, saleNumber, subtotal, total, discountTotal } = input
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
      total,
      discountTotal: discountTotal ?? new Decimal(0),
      lifecycleStatus,
      paymentStatus: 'UNPAID',
      placedAt: new Date(),
      quoteExpiresAt: quoteExpiresAt ? new Date(quoteExpiresAt) : null,
      notes: notes ?? null,
    },
  })
}
