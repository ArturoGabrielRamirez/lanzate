import { Prisma } from '@prisma/client'

import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import type { PrismaTransactionClient } from '@/features/global/types'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { deductOrderStockData } from '@/features/sales/data/deduct-order-stock.data'
import { getOrderReopenBlockerData } from '@/features/sales/data/get-order-reopen-blocker.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data'
import { validateVariantAvailabilityData } from '@/features/sales/data/validate-variant-availability.data'
import type { SelectedPaymentMethodSnapshot } from '@/features/sales/types/order-creation.types'
import type { ReopenCancelledOrderResult } from '@/features/sales/types/order-reopen.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { reopenedFulfillmentStatus } from '@/features/sales/utils/fulfillment-transitions'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { reservationDeadline } from '@/features/sales/utils/reservation-deadline'
import { getCheckoutSettingsData } from '@/features/stores/data/get-checkout-settings.data'
import { lockBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data'
import { prisma } from '@/lib/prisma'


/**
 * "Reactivar pedido" on the order detail (M23): a Mercado Pago payment or a
 * transfer arrived after the order was cancelled (by hand, or because its
 * reservation expired), and the store wants to sell it after all.
 *
 * - Only a cancelled order whose stock was held and never taken
 *   (getOrderReopenBlockerData): its reservations, released when it was
 *   cancelled, are held again. One reservation per order + branch + variant is
 *   unique in the base, so the same rows go back to ACTIVE.
 * - Not if a line's variant was archived since (sales-bajo-archived-variant-stock.md):
 *   its stock went to 0 and it can't be sold — a clear message instead of "sin stock".
 * - Its units may have been sold meanwhile: availability is checked again under
 *   the stock lock — if they're gone it fails with "sin stock" and nothing changes.
 * - Paid (the late Mercado Pago payment): the stock leaves now, the same way the
 *   webhook does it for an open order. With a balance due: an online order gets
 *   a new deadline for its method, so it expires again if nobody pays.
 * - Its fulfillments go back to where they were, and the cancellation is removed.
 */
export async function reopenCancelledOrderService(
  orderId: string,
  storeId: string,
  actorUserId: string,
  now = new Date(),
): Promise<ReopenCancelledOrderResult> {
  const settings = await getCheckoutSettingsData(storeId)

  return prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, orderId)
    const order = await tx.order.findFirst({
      where: { id: orderId, storeId },
      select: { channel: true, lifecycleStatus: true, paymentStatus: true, selectedPaymentMethod: true },
    })
    if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    // Already reopened (a second click, another tab): nothing to do twice
    if (order.lifecycleStatus !== 'CANCELLED') throw new PosOrderError(ORDER_ERROR_MESSAGES.NOT_REOPENABLE)

    const blocker = await getOrderReopenBlockerData(orderId, tx)
    if (blocker === 'STOCK_DEDUCTED') throw new PosOrderError(ORDER_ERROR_MESSAGES.REOPEN_STOCK_DEDUCTED)
    if (blocker === 'HANDED_OVER') throw new PosOrderError(ORDER_ERROR_MESSAGES.REOPEN_HANDED_OVER)

    // Sorted, like every stock lock, so two orders never lock in opposite order
    const reservations = await tx.inventoryReservation.findMany({
      where: { orderId, status: 'RELEASED' },
      select: { id: true, variantId: true, branchId: true, quantity: true },
      orderBy: [{ variantId: 'asc' }, { branchId: 'asc' }],
    })

    // Their branches before the variants and the stock rows, the order every
    // stock writer uses (sales-bajo-stock-lock-order.md): a transfer or a
    // branch close at the same instant goes first or waits, instead of this
    // holding the stock rows and asking for the branch when the paid deduction
    // writes its movements (deadlock)
    await lockBranchesForStockData(tx, reservations.map((r) => r.branchId))

    // A line of a variant archived since ("Eliminar variante" with sales) can't
    // come back: its stock went to 0 and nobody can sell it. Said plainly
    // instead of "sin stock". FOR KEY SHARE holds the variants so an archive at
    // the same instant waits and then sees this order OPEN (and is blocked).
    await assertNoArchivedVariants(tx, orderId)

    for (const r of reservations) await validateVariantAvailabilityData(r.variantId, r.quantity, r.branchId, tx)

    const paid = order.paymentStatus === 'PAID'
    const method = (order.selectedPaymentMethod as SelectedPaymentMethodSnapshot | null)?.method ?? null
    const reservedUntil = !paid && order.channel === 'STOREFRONT' ? reservationDeadline(method, settings, now) : null
    if (reservations.length > 0) {
      await tx.inventoryReservation.updateMany({
        where: { id: { in: reservations.map((r) => r.id) } },
        data: { status: 'ACTIVE', releasedAt: null, expiresAt: reservedUntil },
      })
    }

    // Cancelling only kept CANCELLED; a digital product revoked before that stays revoked
    const fulfillments = await tx.orderFulfillment.findMany({
      // (NOT on a nullable column would also drop the rows where it's null)
      where: { orderId, status: 'CANCELLED', OR: [{ digitalStatus: null }, { digitalStatus: { notIn: ['REVOKED', 'EXPIRED'] } }] },
      select: { id: true, type: true, status: true, deliveryStatus: true, pickupStatus: true, digitalStatus: true },
    })
    for (const fulfillment of fulfillments) {
      await tx.orderFulfillment.update({
        where: { id: fulfillment.id },
        data: { status: reopenedFulfillmentStatus(fulfillment), cancelledAt: null },
      })
    }

    // One cancellation per order (unique): cancelling it again creates a new one
    await tx.orderCancellation.deleteMany({ where: { orderId } })
    await tx.order.update({ where: { id: orderId }, data: { lifecycleStatus: 'OPEN', cancelledAt: null } })

    await insertOrderEventData(
      tx,
      createOrderEventData(orderId, actorUserId, {
        eventType: 'NOTE_ADDED',
        message: paid ? 'Order reopened, paid: stock deducted.' : 'Order reopened: stock held again.',
        metadata: { orderReopened: { paid, reservedUntil: reservedUntil?.toISOString() ?? null } },
      }),
    )

    if (paid) {
      // The same deduction the webhook does for an open order: the money is
      // in, so nothing short blocks it — what's missing is noted on the order
      await deductOrderStockData({
        tx,
        orderId,
        createdByUserId: actorUserId,
        tolerateShortStock: true,
        reservedOnly: true,
      })
      await maybeCompleteOrderLifecycle(tx, orderId)
    }

    return { paid, reservedUntil }
  }, STOCK_TRANSACTION_OPTIONS)
}

/** Throws REOPEN_VARIANT_ARCHIVED (with the line's name) if any line's variant is archived. */
async function assertNoArchivedVariants(tx: PrismaTransactionClient, orderId: string): Promise<void> {
  const items = await tx.orderItem.findMany({
    where: { orderId, variantId: { not: null } },
    select: { variantId: true },
  })
  const variantIds = Array.from(new Set(items.map((i) => i.variantId!))).sort()
  if (variantIds.length === 0) return

  await tx.$executeRaw(Prisma.sql`SELECT 1 FROM product_variants WHERE id IN (${Prisma.join(variantIds)}) ORDER BY id FOR KEY SHARE`)
  const archived = await tx.orderItem.findFirst({
    where: { orderId, variant: { deletedAt: { not: null } } },
    select: { productNameSnapshot: true, variantNameSnapshot: true },
  })
  if (archived) {
    const product = archived.variantNameSnapshot
      ? `${archived.productNameSnapshot} (${archived.variantNameSnapshot})`
      : archived.productNameSnapshot
    throw new PosOrderError(ORDER_ERROR_MESSAGES.REOPEN_VARIANT_ARCHIVED, { product })
  }
}
