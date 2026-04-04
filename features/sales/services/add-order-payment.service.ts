'use server'

import { addOrderPaymentData } from '@/features/sales/data/add-order-payment.data'
import type { AddOrderPaymentInput, AddOrderPaymentResult } from '@/features/sales/types/order-creation.types'
import { prisma } from '@/lib/prisma'

export type { AddOrderPaymentInput, AddOrderPaymentResult }

/**
 * Add Order Payment Service
 *
 * Adds one or more in-person payments to an existing OPEN/UNPAID POS order.
 * On payment completion, deducts inventory and completes lifecycle if applicable.
 *
 * Only supports in-person POS methods (CASH, CARD, TRANSFER, OTHER).
 * MERCADOPAGO payments go through the storefront checkout flow.
 */
export async function addOrderPaymentService(
  userId: string,
  input: AddOrderPaymentInput
): Promise<AddOrderPaymentResult> {
  const { orderId, payments } = input

  if (payments.length === 0) {
    throw new Error('At least one payment is required')
  }

  // Verify order exists and user has access (via store ownership)
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      store: { ownerId: userId },
    },
    select: { id: true, branchId: true },
  })

  if (!order) throw new Error(`Order not found or access denied: ${orderId}`)

  await prisma.$transaction(async (tx) => {
    await addOrderPaymentData({
      tx,
      orderId,
      branchId: order.branchId,
      payments,
      createdByUserId: userId,
    })
  })

  const updated = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { paymentStatus: true },
  })

  return { orderId, paymentStatus: updated.paymentStatus }
}
