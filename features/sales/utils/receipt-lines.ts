import type { ReceiptLines, ReceiptOrderInput } from '@/features/sales/types/receipt.types'

/**
 * Build Receipt Lines
 *
 * How an already saved order is shown so its numbers add up (ticket, buyer
 * tracking): each line at list price — quantity × unit price — with its
 * discount (and campaign name) below, so the lines add up to the subtotal and
 * subtotal − discount + tax + shipping + payment surcharge = total.
 *
 * Never invents numbers: orders that do not add up (e.g. legacy orders whose
 * subtotal was stored already discounted) are shown as stored and flagged
 * with isConsistent = false. Compares in cents.
 */
export function buildReceiptLines(order: ReceiptOrderInput, campaigns: Map<string, string>): ReceiptLines {
  const lines = order.items.map((item) => ({
    id: item.id,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineGross: fromCents(toCents(item.unitPrice) * item.quantity),
    lineDiscount: item.lineDiscount,
    lineNet: item.lineTotal,
    campaignName: item.lineDiscount > 0 ? (campaigns.get(item.id) ?? null) : null,
  }))

  const grossCents = lines.reduce((sum, line) => sum + toCents(line.lineGross), 0)
  const totalCents =
    toCents(order.subtotal) - toCents(order.discountTotal) + toCents(order.taxTotal) + toCents(order.shippingTotal) +
    toCents(order.surchargeTotal ?? 0)

  return {
    lines,
    isConsistent: grossCents === toCents(order.subtotal) && totalCents === toCents(order.total),
  }
}

function toCents(amount: number): number {
  return Math.round(amount * 100 + 1e-6)
}

function fromCents(cents: number): number {
  return cents / 100
}
