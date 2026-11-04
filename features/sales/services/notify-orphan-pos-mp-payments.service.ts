import { Payment } from 'mercadopago'

import { MP_QR_EXTERNAL_REFERENCE_PREFIX } from '@/features/marketplace/constants/pos-qr.constants'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import { errorMessageOf } from '@/features/sales/utils/is-transient-error'
import { prisma } from '@/lib/prisma'

/** "más de 15 minutos" (decision 2026-11-01, question 3 of pos-pending-mp-verification.md). */
const ORPHAN_POS_PAYMENT_MIN_AGE_MS = 15 * 60 * 1000
/** Same reasoning as getPosMpTransferCandidatesService: a date filter at search time comes back empty silently, so the last N by date_created is filtered in code instead. */
const SEARCH_LIMIT = 20

export type NotifyOrphanPosMpPaymentsResult = { checked: number; notified: number; failed: number }

/**
 * Notifies the owner about an approved POS QR MercadoPago payment that still
 * has no sale on record 15+ minutes later (block 1, audit C3, decided
 * 2026-11-01 in pos-pending-mp-verification.md, question 3).
 *
 * Deliberately NOT part of the webhook (applyMpPaymentToOrderService's
 * `kind: 'pos'` path): in a normal charge the payment is approved *before*
 * the POS creates the sale (the cashier only records the sale once it sees
 * the payment), so checking this at webhook time would false-alarm on every
 * QR charge. Only the scheduled reconciliation, well after the fact, can
 * tell a normal in-flight charge from one that never became a sale.
 *
 * Runs once per connected store (same reasoning as refresh-tokens scanning
 * every connection): searches that store's own MercadoPago account for its
 * most recent payments — same "no date filter at search time, filter in
 * code" pattern as getPosMpTransferCandidatesService, which is the one
 * proven to actually return results — and keeps the ones that are:
 * - `approved`;
 * - a POS QR payment of *this* store (`external_reference` starts with
 *   `pos:{storeId}:`, same prefix check as verifyPosMpPaymentsService);
 * - approved 15+ minutes ago;
 * - not already captured by any `OrderPayment` (the sale was eventually
 *   created, normally or by hand);
 * - not already notified (a `Notification` of this type already carries
 *   that `mpPaymentId` in its payload — same Prisma JSON-path filter as
 *   getDeletionStateByCodeData).
 *
 * `fireNotification` is fire-and-forget by design, so the notification row
 * may not exist yet the instant this function returns — but it will exist
 * long before the next run 10 minutes later. Two overlapping runs (the daily
 * Vercel cron landing next to the 10-minute Supabase pg_cron) could in
 * theory double-notify the same payment; accepted, same class of limit as
 * the other 📌 notes in the audit.
 */
export async function notifyOrphanPosMpPaymentsService(now = new Date()): Promise<NotifyOrphanPosMpPaymentsResult> {
  const connections = await prisma.storeMercadoPagoConnection.findMany({
    where: { status: 'CONNECTED', accessTokenEncrypted: { not: null }, store: { deletedAt: null } },
    select: { storeId: true, accessTokenEncrypted: true },
  })

  const result: NotifyOrphanPosMpPaymentsResult = { checked: 0, notified: 0, failed: 0 }

  for (const connection of connections) {
    result.checked += 1
    try {
      const notified = await notifyOrphanPosMpPaymentsForStore(connection.storeId, connection.accessTokenEncrypted!, now)
      result.notified += notified
    } catch (error) {
      result.failed += 1
      console.error(`[notify-orphan-pos-mp] store ${connection.storeId}:`, errorMessageOf(error))
    }
  }

  return result
}

async function notifyOrphanPosMpPaymentsForStore(storeId: string, accessTokenEncrypted: string, now: Date): Promise<number> {
  const accessToken = decryptToken(accessTokenEncrypted)
  const config = getMercadoPagoConfigForToken(accessToken)
  const search = await new Payment(config).search({ options: { sort: 'date_created', criteria: 'desc', limit: SEARCH_LIMIT } })

  const prefix = `${MP_QR_EXTERNAL_REFERENCE_PREFIX}:${storeId}:`
  const candidates = (search.results ?? []).filter((p): p is typeof p & { id: string | number } => {
    if (p.id == null || p.status !== 'approved' || !p.external_reference?.startsWith(prefix)) return false
    const approvedAt = p.date_approved ?? p.date_created
    if (!approvedAt) return false
    return now.getTime() - new Date(approvedAt).getTime() >= ORPHAN_POS_PAYMENT_MIN_AGE_MS
  })
  if (candidates.length === 0) return 0

  const ids = candidates.map((p) => String(p.id))
  const used = await prisma.orderPayment.findMany({ where: { mpPaymentId: { in: ids } }, select: { mpPaymentId: true } })
  const usedIds = new Set(used.map((u) => u.mpPaymentId))

  let notified = 0
  for (const candidate of candidates) {
    const mpPaymentId = String(candidate.id)
    if (usedIds.has(mpPaymentId)) continue

    const alreadyNotified = await prisma.notification.findFirst({
      where: { storeId, type: 'ORPHAN_POS_PAYMENT', payload: { path: ['mpPaymentId'], equals: mpPaymentId } },
      select: { id: true },
    })
    if (alreadyNotified) continue

    fireNotification({
      storeId,
      type: 'ORPHAN_POS_PAYMENT',
      // No `permission`: resolveNotificationRecipientsData then resolves only the owner, per the decision ("se avisa al dueño").
      payload: {
        mpPaymentId,
        amount: candidate.transaction_amount ?? 0,
        approvedAt: candidate.date_approved ?? candidate.date_created ?? now.toISOString(),
      },
    })
    notified += 1
  }

  return notified
}
