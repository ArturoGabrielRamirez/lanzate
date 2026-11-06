import type { OrderRefundLine, RefundSelection } from '@/features/sales/types/order-detail.types'
import type { OrderRefundItemSelection } from '@/features/sales/types/order-management.types'
import { computeRefundLineAmount } from '@/features/sales/utils/compute-refund-line-amount'

/** Units of a line still not given back. */
export function getRemainingQuantity(line: OrderRefundLine): number {
  return Math.max(0, line.quantity - line.returnedQuantity)
}

/**
 * The picked lines with a usable quantity (the stepper text clamped to
 * 1…remaining). A line whose text is empty or half-typed is left out.
 */
export function parseRefundSelection(lines: OrderRefundLine[], selection: RefundSelection): OrderRefundItemSelection[] {
  const items: OrderRefundItemSelection[] = []
  for (const line of lines) {
    const raw = selection[line.orderItemId]
    if (raw === undefined) continue
    const parsed = parseInt(raw, 10)
    const remaining = getRemainingQuantity(line)
    if (!Number.isFinite(parsed) || parsed < 1 || remaining === 0) continue
    items.push({ orderItemId: line.orderItemId, quantity: Math.min(parsed, remaining) })
  }
  return items
}

/** What the picked units were charged, line by line. */
export function computeRefundSelectionValue(lines: OrderRefundLine[], items: OrderRefundItemSelection[]): number {
  const lineById = new Map(lines.map((line) => [line.orderItemId, line]))
  const cents = items.reduce((sum, item) => {
    const line = lineById.get(item.orderItemId)
    return line ? sum + Math.round(computeRefundLineAmount(line.lineTotal, line.quantity, item.quantity) * 100) : sum
  }, 0)
  return cents / 100
}

/** Every unit still unreturned is picked. */
export function isFullRefundSelection(lines: OrderRefundLine[], items: OrderRefundItemSelection[]): boolean {
  const pickedById = new Map(items.map((item) => [item.orderItemId, item.quantity]))
  const pending = lines.filter((line) => getRemainingQuantity(line) > 0)
  return pending.length > 0 && pending.every((line) => pickedById.get(line.orderItemId) === getRemainingQuantity(line))
}

/**
 * Amount the dialog proposes for a selection. Nothing picked (money-only) or
 * everything picked: the whole refundable balance, which also covers shipping
 * and surcharges. Otherwise the picked units' value, never above the balance.
 */
export function computeSuggestedRefundAmount(
  lines: OrderRefundLine[],
  items: OrderRefundItemSelection[],
  refundableAmount: number,
): number {
  if (items.length === 0 || isFullRefundSelection(lines, items)) return refundableAmount
  return Math.min(computeRefundSelectionValue(lines, items), refundableAmount)
}
