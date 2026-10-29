import { Payment } from 'mercadopago'

import type { MPPaymentData } from '@/features/billing/types/billing'
import { toMpPaymentData } from '@/features/billing/utils/getMercadoPagoPayment'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { applyMpPaymentToOrderService } from '@/features/sales/services/apply-mp-payment-to-order.service'
import { errorMessageOf } from '@/features/sales/utils/is-transient-error'
import { prisma } from '@/lib/prisma'

import type { StoreMercadoPagoConnection } from '@prisma/client'

/** Approved last: a capture is sticky, so applying the other attempts first never undoes it. */
const APPLY_ORDER: Record<string, number> = { rejected: 0, cancelled: 0, pending: 1, in_process: 1, authorized: 2, approved: 3 }

async function searchMpPaymentsByReference(accessToken: string, externalReference: string): Promise<MPPaymentData[]> {
  const search = await new Payment(getMercadoPagoConfigForToken(accessToken)).search({
    options: { external_reference: externalReference },
  })
  return (search.results ?? []).map((result) => toMpPaymentData(result))
}

export type ReconcileOrderMpPaymentsResult = {
  /** The order's MercadoPago payment status after reconciling. */
  paid: boolean
  /** MercadoPago payments found for the order's references. */
  found: number
}

/**
 * Asks MercadoPago for the payments of one order and applies them
 * (block 1, audit C3) — for when the notification never arrived or failed.
 *
 * Searches by each pending MercadoPago row's external_reference with the
 * store's own token (same lookup as the POS's check-pos-mp-payment) and runs
 * every result through applyMpPaymentToOrderService, so the same rules as
 * the webhook apply: store and collector checks, amount, duplicates, refunds.
 * Used by the scheduled reconciliation and the "Verificar pago" button.
 */
export async function reconcileOrderMpPaymentsService(
  orderId: string,
  connection: Pick<StoreMercadoPagoConnection, 'storeId' | 'mpSellerUserId' | 'accessTokenEncrypted'>,
): Promise<ReconcileOrderMpPaymentsResult> {
  if (!connection.accessTokenEncrypted || !connection.mpSellerUserId) throw new Error('NO_CONNECTION')
  const accessToken = decryptToken(connection.accessTokenEncrypted)

  const rows = await prisma.orderPayment.findMany({
    where: { orderId, method: 'MERCADOPAGO', mpExternalReference: { not: null }, order: { storeId: connection.storeId } },
    select: { mpExternalReference: true },
  })
  const references = [...new Set(rows.map((row) => row.mpExternalReference!))]

  let found = 0
  for (const reference of references) {
    const payments = await searchMpPaymentsByReference(accessToken, reference)
    found += payments.length
    payments.sort((a, b) => (APPLY_ORDER[a.status] ?? 1) - (APPLY_ORDER[b.status] ?? 1))
    for (const mpPayment of payments) {
      await applyMpPaymentToOrderService({ storeId: connection.storeId, mpSellerUserId: connection.mpSellerUserId, mpPayment })
    }
  }

  const captured = await prisma.orderPayment.count({ where: { orderId, method: 'MERCADOPAGO', status: 'CAPTURED' } })
  return { paid: captured > 0, found }
}

const MIN_AGE_MS = 10 * 60 * 1000
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const BATCH_SIZE = 50

export type ReconcilePendingMpPaymentsResult = { checked: number; paid: number; failed: number }

/**
 * Scheduled reconciliation (block 1, audit C3): open online orders whose
 * MercadoPago payment is still PENDING between 10 minutes and 7 days after
 * the payment row was created. 10 minutes leaves the webhook its chance
 * first. One order at a time, each in its own transaction (inside
 * applyMpPaymentToOrderService), so one failure never stops the rest.
 */
export async function reconcilePendingMpPaymentsService(now = new Date()): Promise<ReconcilePendingMpPaymentsResult> {
  const pending = await prisma.orderPayment.findMany({
    where: {
      method: 'MERCADOPAGO',
      status: 'PENDING',
      mpExternalReference: { not: null },
      createdAt: { lte: new Date(now.getTime() - MIN_AGE_MS), gte: new Date(now.getTime() - MAX_AGE_MS) },
      order: { channel: 'STOREFRONT', lifecycleStatus: 'OPEN' },
    },
    select: { orderId: true, order: { select: { storeId: true } } },
    orderBy: { createdAt: 'asc' },
    take: BATCH_SIZE,
  })

  const orders = new Map(pending.map((row) => [row.orderId, row.order.storeId]))
  const connections = new Map<string, StoreMercadoPagoConnection | null>()
  const result: ReconcilePendingMpPaymentsResult = { checked: 0, paid: 0, failed: 0 }

  for (const [orderId, storeId] of orders) {
    if (!connections.has(storeId)) {
      connections.set(
        storeId,
        await prisma.storeMercadoPagoConnection.findFirst({ where: { storeId, status: 'CONNECTED', store: { deletedAt: null } } }),
      )
    }
    const connection = connections.get(storeId)
    if (!connection) continue

    result.checked += 1
    try {
      const { paid } = await reconcileOrderMpPaymentsService(orderId, connection)
      if (paid) result.paid += 1
    } catch (error) {
      result.failed += 1
      console.error(`[reconcile-mp] order ${orderId}:`, errorMessageOf(error))
    }
  }

  return result
}
