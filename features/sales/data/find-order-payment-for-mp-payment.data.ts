import type { PrismaTransactionClient } from '@/features/global/types'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

export type OrderPaymentMatch = { orderPaymentId: string; orderId: string }

/**
 * Which OrderPayment a MercadoPago payment belongs to (block 1, audits C2.2 and A4).
 *
 * 1. The row that already holds this exact mpPaymentId — if it belongs to
 *    another store, 'OTHER_STORE' (never touched).
 * 2. Otherwise a row of THIS store with the payment's external_reference,
 *    preferring one with no MP payment yet, then one not captured, then the
 *    newest; a CANCELLED row (an old storefront link replaced by a new one,
 *    block 2) only as a last resort. Before, the lookup ran across every store, so a payment from
 *    store A carrying the id of store B's order could pay it.
 */
export async function findOrderPaymentForMpPaymentData(
  tx: Tx,
  { storeId, mpPaymentId, externalReference }: { storeId: string; mpPaymentId: string; externalReference: string | null },
): Promise<OrderPaymentMatch | 'OTHER_STORE' | null> {
  const exact = await tx.orderPayment.findUnique({
    where: { mpPaymentId },
    select: { id: true, orderId: true, order: { select: { storeId: true } } },
  })
  if (exact) return exact.order.storeId === storeId ? { orderPaymentId: exact.id, orderId: exact.orderId } : 'OTHER_STORE'

  if (!externalReference) return null

  const rows = await tx.orderPayment.findMany({
    where: { mpExternalReference: externalReference, method: 'MERCADOPAGO', order: { storeId } },
    select: { id: true, orderId: true, mpPaymentId: true, status: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  })
  if (rows.length === 0) return null

  const rank = (row: (typeof rows)[number]) =>
    (row.status === 'CANCELLED' ? 4 : 0) + (row.mpPaymentId ? 2 : 0) + (row.status === 'CAPTURED' ? 1 : 0)
  const best = [...rows].sort((a, b) => rank(a) - rank(b))[0]
  return { orderPaymentId: best.id, orderId: best.orderId }
}
