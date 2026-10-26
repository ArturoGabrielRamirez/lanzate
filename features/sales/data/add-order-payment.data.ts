import { Prisma } from '@prisma/client'

import { TERMINAL_PAYMENT_STATUSES } from '@/features/sales/constants/pos-order'
import { consumeOrderReservations } from '@/features/sales/data/consume-order-reservations.data'
import { hasSaleDeductionData } from '@/features/sales/data/has-sale-deduction.data'
import { listOrderReservations } from '@/features/sales/data/list-order-reservations.data'
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import type { AddOrderPaymentDataInput } from '@/features/sales/types/order-creation.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { isVariantInventoryTracked } from '@/features/storefront/orders/data/get-available-quantity.data'

const { Decimal } = Prisma

/**
 * Add Order Payment (data layer)
 *
 * Creates CAPTURED OrderPayment(s) for an OPEN order, recalculates payment status,
 * and if the order becomes fully paid, deducts inventory + completes lifecycle.
 *
 * Must be called inside a prisma.$transaction.
 * Sorts variantIds alphabetically before locking to prevent deadlocks.
 */
export async function addOrderPaymentData(input: AddOrderPaymentDataInput): Promise<void> {
  const {
    tx,
    orderId,
    branchId,
    payments,
    createdByUserId,
    skipInventoryDeduction = false,
    forceInventoryDeduction = false,
    skipEvent = false,
  } = input

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      lifecycleStatus: true,
      paymentStatus: true,
      items: {
        select: {
          id: true,
          variantId: true,
          quantity: true,
        },
      },
    },
  })

  if (!order) throw new Error(`Order not found: ${orderId}`)
  if (order.lifecycleStatus !== 'OPEN' && order.lifecycleStatus !== 'QUOTE') {
    throw new Error(`Cannot add payment to order with lifecycleStatus=${order.lifecycleStatus}`)
  }

  const previousPaymentStatus = order.paymentStatus

  // Create each payment as CAPTURED
  for (const p of payments) {
    await tx.orderPayment.create({
      data: {
        orderId,
        method: p.method,
        status: 'CAPTURED',
        amount: new Decimal(p.amount),
        currency: 'ARS',
        paidAt: new Date(),
        ...(p.mpPaymentId ? { mpPaymentId: p.mpPaymentId, provider: 'MERCADOPAGO' } : {}),
        ...(p.metadata ? { metadata: p.metadata as Prisma.InputJsonObject } : {}),
      },
    })
  }

  const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderId)

  // If payment status became terminal, deduct inventory (skip for pre-orders).
  // forceInventoryDeduction covers offline sales charged short at the counter: the
  // goods already left, so stock is deducted even though the order is not fully paid.
  const isTerminal = TERMINAL_PAYMENT_STATUSES.includes(newPaymentStatus as typeof TERMINAL_PAYMENT_STATUSES[number])
  if (!skipInventoryDeduction && (isTerminal || forceInventoryDeduction)) {
    // 1. Check for reservations first. If found, consuming them handles the inventory deduction.
    const activeReservations = await listOrderReservations(tx, orderId, 'ACTIVE')

    if (activeReservations.length > 0) {
      await consumeOrderReservations(tx, orderId)
    } else if (!(await hasSaleDeductionData(tx, orderId))) {
      // 2. Manual deduction for orders without reservations (standard sales).
      // Skipped when this order already deducted stock (an offline sale charged
      // short, now receiving the missing payment) so stock is never deducted twice.
      // Aggregate quantities by variantId
      const quantitiesByVariant = new Map<string, number>()
      for (const item of order.items) {
        if (!item.variantId) continue
        quantitiesByVariant.set(
          item.variantId,
          (quantitiesByVariant.get(item.variantId) ?? 0) + item.quantity
        )
      }

      // Sort alphabetically to prevent deadlocks on concurrent transactions
      const sortedVariantIds = Array.from(quantitiesByVariant.keys()).sort()

      for (const variantId of sortedVariantIds) {
        const quantity = quantitiesByVariant.get(variantId)!

        const tracked = await isVariantInventoryTracked(variantId, tx)

        if (!tracked) continue

        // Pessimistic lock before reading inventory
        await tx.$executeRaw(
          Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${branchId} FOR UPDATE`
        )

        const inventory = await tx.variantInventory.findUnique({
          where: { variantId_branchId: { variantId, branchId } },
          select: { quantity: true },
        })

        const available = inventory?.quantity ?? 0
        if (available < quantity) {
          throw new Error(
            `Insufficient stock for variant ${variantId} at branch ${branchId}. Available: ${available}, Requested: ${quantity}`
          )
        }

        await tx.variantInventory.update({
          where: { variantId_branchId: { variantId, branchId } },
          data: { quantity: { decrement: quantity } },
        })

        await tx.inventoryMovement.create({
          data: {
            variantId,
            branchId,
            type: 'SALE_DEDUCT',
            quantityDelta: -quantity,
            orderId,
            createdByUserId,
          },
        })
      }
    }

    // Stock is now confirmed — advance any AWAITING_STOCK fulfillments to PENDING
    // so the store can proceed with preparation/dispatch.
    await tx.orderFulfillment.updateMany({
      where: { orderId, status: 'AWAITING_STOCK' },
      data: { status: 'PENDING' },
    })
  }

  await maybeCompleteOrderLifecycle(tx, orderId)

  if (!skipEvent) {
    const eventData = createOrderEventData(orderId, createdByUserId, {
      eventType: 'PAYMENT_UPDATED',
      from: { paymentStatus: previousPaymentStatus, paidTotal: 0 },
      to: { paymentStatus: newPaymentStatus, paidTotal: 0 },
    })
    await tx.orderEvent.create({ data: eventData })
  }
}
