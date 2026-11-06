/**
 * Value of `quantity` units of an order line at the price actually charged.
 *
 * `lineTotal` already carries the line's campaign discount and tax, so the
 * unit value is `lineTotal / lineQuantity`. Returning the whole line gives the
 * exact `lineTotal`, so giving every unit back never drifts by a cent; partial
 * quantities are rounded to the cent (sales-full-audit-2026-10-28.md, A1).
 */
export function computeRefundLineAmount(lineTotal: number, lineQuantity: number, quantity: number): number {
  if (quantity <= 0 || lineQuantity <= 0) return 0
  if (quantity >= lineQuantity) return lineTotal
  return Math.round((Math.round(lineTotal * 100) * quantity) / lineQuantity) / 100
}
