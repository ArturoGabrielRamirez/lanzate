import { OrderExpiredEmail } from '@/features/global/components/email-templates/OrderExpiredEmail'
import { sendEmail } from '@/features/global/services/email.service'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import {
  RESERVATION_EXPIRED_REASON,
  RESERVATION_EXPIRY_BATCH_SIZE,
  RESERVATION_EXPIRY_GRACE_MS,
} from '@/features/sales/constants/reservation-expiry.constants'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import { reconcileOrderMpPaymentsService } from '@/features/sales/services/reconcile-order-mp-payments.service'
import type { SelectedPaymentMethodSnapshot } from '@/features/sales/types/order-creation.types'
import type { ExpireReservationsResult } from '@/features/sales/types/order-stock.types'
import { errorMessageOf } from '@/features/sales/utils/is-transient-error'
import { buildStorefrontOrderUrl } from '@/features/storefront/utils/storefront-order-url'
import { prisma } from '@/lib/prisma'

/**
 * Scheduled job (block 3, C4): cancels the unpaid online orders whose
 * reservation expired, so their stock is never held forever.
 *
 * - Only OPEN online orders with nothing paid, whose reservation expired more
 *   than RESERVATION_EXPIRY_GRACE_MS ago (lets a payment approved right at
 *   the limit arrive), and nothing handed over (D7: picked up, delivered or on
 *   its way unpaid — the buyer has the goods). Re-checked under the order
 *   lock when cancelling, so a handover at the same instant wins.
 * - Mercado Pago orders are reconciled first: if the buyer paid and the
 *   notification never came, the order gets paid instead of cancelled. If
 *   Mercado Pago can't be asked right now, the order waits for the next run.
 * - Cancelled with RESERVATION_EXPIRED by the system (no user), releasing
 *   the reservation; the Mercado Pago link is expired by cancelOrderService.
 * - The owner (and can_update_orders) is notified; the buyer gets an email.
 * - In batches, each order on its own: one failure never stops the rest.
 */
export async function expireReservationsService(now = new Date()): Promise<ExpireReservationsResult> {
  const cutoff = new Date(now.getTime() - RESERVATION_EXPIRY_GRACE_MS)
  const candidates = await prisma.order.findMany({
    where: {
      channel: 'STOREFRONT',
      lifecycleStatus: 'OPEN',
      paymentStatus: 'UNPAID',
      reservations: { some: { status: 'ACTIVE', expiresAt: { lte: cutoff } } },
      fulfillments: {
        none: { OR: [{ status: 'COMPLETED' }, { deliveryStatus: { in: ['IN_TRANSIT', 'ARRIVING'] } }] },
      },
    },
    select: {
      id: true,
      storeId: true,
      saleNumber: true,
      customerName: true,
      customerEmail: true,
      selectedPaymentMethod: true,
      store: { select: { name: true, subdomain: true } },
    },
    orderBy: { createdAt: 'asc' },
    take: RESERVATION_EXPIRY_BATCH_SIZE,
  })

  const result: ExpireReservationsResult = { checked: candidates.length, cancelled: 0, paid: 0, failed: 0 }

  for (const order of candidates) {
    try {
      const selected = order.selectedPaymentMethod as SelectedPaymentMethodSnapshot | null
      if (selected?.method === 'MERCADOPAGO') {
        const connection = await prisma.storeMercadoPagoConnection.findFirst({
          where: { storeId: order.storeId, status: 'CONNECTED', store: { deletedAt: null } },
        })
        if (connection) {
          // Throws if Mercado Pago is down: the order waits for the next run
          await reconcileOrderMpPaymentsService(order.id, connection)
          const after = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, select: { paymentStatus: true } })
          if (after.paymentStatus !== 'UNPAID') {
            result.paid += 1
            continue
          }
        }
      }

      const cancelled = await cancelOrderService({
        orderId: order.id,
        cancelledByUserId: null,
        reasonCode: RESERVATION_EXPIRED_REASON,
        stockReturnMode: 'NONE',
        onlyIfReservationExpiredBefore: cutoff,
      })
      if (cancelled.lifecycleStatus !== 'CANCELLED') continue
      result.cancelled += 1

      fireNotification({
        storeId: order.storeId,
        type: 'ORDER_CANCELLED',
        payload: { orderId: order.id, orderNumber: String(order.saleNumber), reasonCode: RESERVATION_EXPIRED_REASON },
        permission: 'can_update_orders',
      })

      if (order.customerEmail) {
        const orderNumber = String(order.saleNumber).padStart(4, '0')
        // Awaited: on Vercel, work left after the job's response may never run
        await sendEmail({
          to: order.customerEmail,
          subject: `Tu pedido #${orderNumber} de ${order.store.name} venció`,
          react: OrderExpiredEmail({
            customerName: order.customerName,
            storeName: order.store.name,
            orderNumber,
            orderUrl: buildStorefrontOrderUrl(order.store.subdomain, order.id),
          }),
        }).catch((error) => console.error('[expire-reservations] email:', errorMessageOf(error)))
      }
    } catch (error) {
      result.failed += 1
      console.error(`[expire-reservations] order ${order.id}:`, errorMessageOf(error))
    }
  }

  return result
}
