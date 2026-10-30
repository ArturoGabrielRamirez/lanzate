import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { validateVariantAvailabilityData } from '@/features/sales/data/validate-variant-availability.data'
import { retireOrderMpPaymentLinksService } from '@/features/sales/services/retire-order-mp-payment-links.service'
import type { SelectedPaymentMethodSnapshot } from '@/features/sales/types/order-creation.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { reservationDeadline } from '@/features/sales/utils/reservation-deadline'
import { getCheckoutSettingsData } from '@/features/stores/data/get-checkout-settings.data'
import { prisma } from '@/lib/prisma'

/**
 * "Extender reserva" on the order detail (block 3, decision 3): the customer
 * said they'll come tomorrow, so the order keeps its stock longer.
 *
 * - Only an OPEN online order of the store with a balance due and reservations.
 * - Still valid: the method's deadline is added on top of the current one.
 * - Already expired (the job hasn't cancelled it yet): its units may have been
 *   sold meanwhile, so availability is checked again under the stock lock —
 *   if they're gone, it fails with "sin stock" and nothing is extended.
 * - A Mercado Pago order's pending link is expired afterwards; the next
 *   "Pagar con Mercado Pago" creates one valid until the new deadline.
 */
export async function extendOrderReservationService(orderId: string, storeId: string, actorUserId: string, now = new Date()): Promise<Date> {
  const settings = await getCheckoutSettingsData(storeId)

  const { until, method } = await prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, orderId)
    const order = await tx.order.findFirst({
      where: { id: orderId, storeId },
      select: { channel: true, lifecycleStatus: true, total: true, paidTotal: true, selectedPaymentMethod: true },
    })
    if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    if (order.channel !== 'STOREFRONT' || order.lifecycleStatus !== 'OPEN' || order.total.lte(order.paidTotal)) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.RESERVATION_NOT_EXTENDABLE)
    }

    const reservations = await tx.inventoryReservation.findMany({
      where: { orderId, status: 'ACTIVE' },
      select: { id: true, variantId: true, branchId: true, quantity: true, expiresAt: true },
      orderBy: { variantId: 'asc' },
    })
    if (reservations.length === 0) throw new PosOrderError(ORDER_ERROR_MESSAGES.RESERVATION_NOT_EXTENDABLE)

    const method = (order.selectedPaymentMethod as SelectedPaymentMethodSnapshot | null)?.method ?? null
    const current = reservations.reduce<Date | null>(
      (min, r) => (r.expiresAt && (!min || r.expiresAt < min) ? r.expiresAt : min),
      null,
    )
    const expired = current !== null && current.getTime() <= now.getTime()

    if (expired) {
      // Not holding anything anymore: take the units again, if they're still there
      for (const r of reservations) await validateVariantAvailabilityData(r.variantId, r.quantity, r.branchId, tx)
    }

    const until = reservationDeadline(method, settings, expired || !current ? now : current)
    await tx.inventoryReservation.updateMany({ where: { id: { in: reservations.map((r) => r.id) } }, data: { expiresAt: until } })
    await insertOrderEventData(
      tx,
      createOrderEventData(orderId, actorUserId, {
        eventType: 'NOTE_ADDED',
        message: `Reservation extended until ${until.toISOString()}.`,
        metadata: { reservationExtended: { until: until.toISOString(), wasExpired: expired } },
      }),
    )
    return { until, method }
  }, STOCK_TRANSACTION_OPTIONS)

  if (method === 'MERCADOPAGO') await retireOrderMpPaymentLinksService(orderId)
  return until
}
