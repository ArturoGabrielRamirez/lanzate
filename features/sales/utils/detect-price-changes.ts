import type {
  DetectPriceChangesInput,
  DetectPriceChangesResult,
  PriceDifference,
} from '@/features/sales/types/pos-order-rules.types'

/**
 * Detect Price Changes
 *
 * Compares what the cashier saw (expectedUnitPrice per line, expectedTotal)
 * against what the server is about to charge. Expectations are optional —
 * lines/totals without them are not compared.
 *
 * - PROMO_ENDED: some line was shown with a campaign that no longer applies
 *   and is now charged more (the campaign ended, was paused or changed). With
 *   chained campaigns (D1), losing any one of them counts.
 * - PRICES_CHANGED: any other difference (list price, new campaign, tax, shipping).
 *
 * Compares in integer cents. Expectations are never used to charge.
 */
export function detectPriceChanges({ lines, expectedTotal, total }: DetectPriceChangesInput): DetectPriceChangesResult {
  const differences: PriceDifference[] = []
  let promoEnded = false

  for (const line of lines) {
    if (line.expectedUnitPrice === undefined) continue

    const expectedCents = toCents(line.expectedUnitPrice)
    const chargedCents = toCents(line.effectivePrice)
    if (expectedCents === chargedCents) continue

    differences.push({
      key: line.key,
      productName: line.productName,
      expected: line.expectedUnitPrice,
      charged: line.effectivePrice,
    })

    const lostCampaign = (line.expectedSaleEventIds ?? []).some((id) => !line.saleEventIds.includes(id))
    if (lostCampaign && chargedCents > expectedCents) promoEnded = true
  }

  const totalChanged = expectedTotal !== undefined && toCents(expectedTotal) !== toCents(total)

  if (promoEnded) return { kind: 'PROMO_ENDED', differences }
  if (differences.length > 0 || totalChanged) return { kind: 'PRICES_CHANGED', differences }
  return { kind: null, differences }
}

function toCents(amount: number): number {
  return Math.round(amount * 100 + 1e-6)
}
