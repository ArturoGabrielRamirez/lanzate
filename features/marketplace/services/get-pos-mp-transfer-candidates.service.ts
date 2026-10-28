import { Payment } from 'mercadopago'

import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import type { PosMpTransferCandidate } from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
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
 * - has NO `external_reference` — a QR or a storefront checkout always
 *   carries one (point C), so this leaves exactly the payments nothing else
 *   already claims;
 * - is not already captured on another sale (its mpPaymentId isn't in
 *   OrderPayment) — once picked, it is gone from the list for everyone else;
 * - happened at or after `sinceISO` — the moment this collection was opened,
 *   so a transfer from an hour ago (someone else's sale) doesn't show up.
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

  const searchResult = await new Payment(config).search({
    options: { sort: 'date_approved', criteria: 'desc', limit: 20, range: 'date_approved', begin_date: sinceISO },
  })

  const candidates = (searchResult.results ?? []).filter(
    (p): p is typeof p & { id: string | number } =>
      p.status === 'approved' && !p.external_reference && p.id != null,
  )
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
