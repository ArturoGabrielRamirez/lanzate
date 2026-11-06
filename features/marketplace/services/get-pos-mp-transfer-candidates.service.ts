import { Payment } from 'mercadopago'

import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import type { PosMpTransferCandidate } from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { POS_PAYMENT_CURRENCY } from '@/features/sales/constants/pos-order'
import { prisma } from '@/lib/prisma'

/**
 * Get POS MercadoPago Transfer Candidates
 *
 * "Transferencias recibidas" (decision Q1): since a transfer to the store's
 * MP alias has no number for the cashier to type, this lists approved
 * payments on the store's own MP account that could be one — so the cashier
 * picks the matching row instead of trusting it by eye (audit point 4/D).
 *
 * A row qualifies when it:
 * - is `approved` (money actually moved);
 * - is in the POS currency — the sale would reject any other one (A4);
 * - has NO `external_reference` — a QR or a storefront checkout always
 *   carries one (point C), so this leaves exactly the payments nothing else
 *   already claims;
 * - is not already captured on another sale (its mpPaymentId isn't in
 *   OrderPayment) — once picked, it is gone from the list for everyone else;
 * - happened at or after `sinceISO` — the moment this collection was opened,
 *   so a transfer from an hour ago (someone else's sale) doesn't show up.
 *
 * The MP search itself asks for the same thing getMpRecentPaymentsService
 * does (proven to work, no date filter) — every other condition above,
 * including the `sinceISO` cutoff, is applied here in code instead of via
 * MP's search-time `range`/`begin_date` params. A previous version filtered
 * at the search call (`range: 'date_approved', begin_date: sinceISO`) and a
 * real transfer never showed up: that combination either isn't accepted the
 * way it looks on paper, or needs `end_date` alongside it — MP just returns
 * an empty/short result instead of an error, so it fails silently.
 *
 * Does NOT distinguish a genuine alias transfer from some other deposit that
 * also lacks a reference (point D's limit) — the cashier makes that call by
 * matching the amount and payer, same as checking a bank app by eye.
 */
export async function getPosMpTransferCandidatesService(
  storeId: string,
  sinceISO: string,
): Promise<PosMpTransferCandidate[]> {
  const connection = await getStoreMpConnectionData(storeId)
  if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    return []
  }

  const accessToken = decryptToken(connection.accessTokenEncrypted)
  const config = getMercadoPagoConfigForToken(accessToken)

  let results: Awaited<ReturnType<Payment['search']>>['results']
  try {
    const searchResult = await new Payment(config).search({
      options: { sort: 'date_created', criteria: 'desc', limit: 20 },
    })
    results = searchResult.results
  } catch (error) {
    // Logged, not thrown: an MP hiccup here should never block the cashier
    // from charging unverified (decision Q1.a) — but it must not look
    // identical to "no transfers yet" in the server logs either.
    console.error('[getPosMpTransferCandidatesService] MP search failed', error)
    return []
  }

  const since = new Date(sinceISO).getTime()

  const candidates = (results ?? []).filter((p): p is typeof p & { id: string | number } => {
    if (p.id == null || p.status !== 'approved' || p.external_reference) return false
    if (p.currency_id && p.currency_id !== POS_PAYMENT_CURRENCY) return false
    const approvedAt = p.date_approved ?? p.date_created
    return approvedAt != null && new Date(approvedAt).getTime() >= since
  })
  if (candidates.length === 0) return []

  const ids = candidates.map((p) => String(p.id))
  const used = await prisma.orderPayment.findMany({
    where: { mpPaymentId: { in: ids } },
    select: { mpPaymentId: true },
  })
  const usedIds = new Set(used.map((p) => p.mpPaymentId))

  return candidates
    .filter((p) => !usedIds.has(String(p.id)))
    .map((p) => ({
      mpPaymentId: String(p.id),
      dateApproved: p.date_approved ?? p.date_created ?? new Date().toISOString(),
      amount: p.transaction_amount ?? 0,
      payerEmail: p.payer?.email ?? null,
      operationType: p.operation_type ?? null,
    }))
}
