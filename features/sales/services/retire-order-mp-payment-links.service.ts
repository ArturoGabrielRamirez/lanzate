import { expireMpPaymentLinkService } from '@/features/marketplace/services/expire-mp-payment-link.service'
import { prisma } from '@/lib/prisma'

/**
 * The order no longer takes a Mercado Pago payment — it was paid in the store
 * or cancelled (block 2, A5) — so its pending links stop being payable: their
 * rows become CANCELLED and Mercado Pago expires the preferences.
 *
 * Runs after the business transaction and never throws: a link that can't be
 * expired still expires on its own (30 minutes), and a payment that arrives
 * anyway is recorded by the webhook with its note (block 1).
 */
export async function retireOrderMpPaymentLinksService(orderId: string): Promise<void> {
  try {
    const rows = await prisma.orderPayment.findMany({
      where: { orderId, method: 'MERCADOPAGO', status: { in: ['PENDING', 'FAILED'] }, mpPreferenceId: { not: null } },
      select: { id: true, mpPreferenceId: true, order: { select: { storeId: true, store: { select: { ownerId: true } } } } },
    })
    if (rows.length === 0) return

    await prisma.orderPayment.updateMany({ where: { id: { in: rows.map((row) => row.id) } }, data: { status: 'CANCELLED' } })
    await Promise.all(
      rows.map((row) => expireMpPaymentLinkService(row.order.storeId, row.order.store.ownerId, row.mpPreferenceId!)),
    )
  } catch (error) {
    console.error('[retireOrderMpPaymentLinks]', orderId, error instanceof Error ? error.message : error)
  }
}
