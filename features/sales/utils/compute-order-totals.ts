import type {
  ComputeOrderTotalsInput,
  OrderTotals,
  OrderTotalsLine,
  ShippingTotalInput,
} from '@/features/sales/types/order-totals.types'

/**
 * Compute Order Totals
 *
 * The single totals calculator shared by the POS (screen + server) and the
 * storefront, so every place shows and charges the same numbers.
 *
 * - Works in integer cents internally; unit prices are rounded to cents.
 * - subtotal = Σ list price × qty; discountTotal = Σ (list − final) × qty;
 *   netSubtotal = what the products cost.
 * - Tax applies on netSubtotal only (never on shipping), rounded to cents.
 * - Shipping follows computeShippingTotal (branch → store, free threshold on netSubtotal).
 *   Digital lines are left out of it: the threshold looks at the physical lines
 *   only, and an order with nothing physical pays no shipping (fase 2 of
 *   sales-digital-delivery-plan.md). Without any digital line, as before.
 * - Totals are never rounded: total = netSubtotal + tax + shipping, exact.
 * - belowMinimum / aboveMaximum only report; callers decide whether to block.
 *
 * Pure function — no DB access.
 */
export function computeOrderTotals({
  lines,
  taxRate,
  shipping,
  minimumOrderAmount,
  maximumOrderAmount = null,
}: ComputeOrderTotalsInput): OrderTotals {
  let subtotalCents = 0
  let netCents = 0
  let physicalNetCents = 0
  let physicalLines = 0

  const outLines: OrderTotalsLine[] = lines.map((line) => {
    if (line.quantity < 0) throw new Error(`Negative quantity for line ${line.key}`)
    if (line.listPrice < 0 || line.effectivePrice < 0) throw new Error(`Negative price for line ${line.key}`)

    const listCents = toCents(line.listPrice)
    const effectiveCents = toCents(line.effectivePrice)
    const grossCents = listCents * line.quantity
    const lineNetCents = effectiveCents * line.quantity

    subtotalCents += grossCents
    netCents += lineNetCents
    if (!line.isDigital) {
      physicalNetCents += lineNetCents
      physicalLines += 1
    }

    return {
      key: line.key,
      listPrice: fromCents(listCents),
      effectivePrice: fromCents(effectiveCents),
      quantity: line.quantity,
      lineGross: fromCents(grossCents),
      lineDiscount: fromCents(grossCents - lineNetCents),
      lineNet: fromCents(lineNetCents),
    }
  })

  const taxCents = roundCents((netCents * taxRate) / 100)
  const hasDigital = physicalLines < lines.length
  const shippingCents =
    hasDigital && physicalLines === 0
      ? 0
      : toCents(computeShippingTotal({ ...shipping, netSubtotal: fromCents(hasDigital ? physicalNetCents : netCents) }))

  return {
    lines: outLines,
    subtotal: fromCents(subtotalCents),
    discountTotal: fromCents(subtotalCents - netCents),
    netSubtotal: fromCents(netCents),
    taxTotal: fromCents(taxCents),
    shippingTotal: fromCents(shippingCents),
    total: fromCents(netCents + taxCents + shippingCents),
    belowMinimum: minimumOrderAmount != null && netCents < toCents(minimumOrderAmount),
    aboveMaximum: maximumOrderAmount != null && netCents > toCents(maximumOrderAmount),
  }
}

/**
 * Compute Shipping Total
 *
 * Shared shipping rule for the POS and the storefront:
 * - Only DELIVERY orders pay shipping.
 * - Rate: branch flat rate → store flat rate → 0.
 * - Free-shipping threshold: branch → store; free when netSubtotal ≥ threshold.
 */
export function computeShippingTotal({
  fulfillmentType,
  netSubtotal,
  branchFlatRate,
  branchFreeAbove,
  storeFlatRate,
  storeFreeAbove,
}: ShippingTotalInput): number {
  if (fulfillmentType !== 'DELIVERY') return 0

  const rate = branchFlatRate ?? storeFlatRate ?? 0
  if (rate <= 0) return 0

  const threshold = branchFreeAbove ?? storeFreeAbove ?? null
  if (threshold !== null && toCents(netSubtotal) >= toCents(threshold)) return 0

  return rate
}

function toCents(amount: number): number {
  return roundCents(amount * 100)
}

/** Rounds a raw cent amount half-up, absorbing float noise (e.g. 2099.79 → 2100). */
function roundCents(rawCents: number): number {
  return Math.round(rawCents + 1e-6)
}

function fromCents(cents: number): number {
  return cents / 100
}
