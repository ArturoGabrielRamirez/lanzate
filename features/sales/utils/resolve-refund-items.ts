import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { OrderRefundItemSelection, RefundableOrderLine, ResolvedRefundItem } from '@/features/sales/types'
import { computeRefundLineAmount } from '@/features/sales/utils/compute-refund-line-amount'

function refundItemsError(key: string, values?: Record<string, string | number>): Error {
  return Object.assign(new Error(key), values ? { messageValues: values } : {})
}

/**
 * Turns the lines and units picked in the refund dialog into what gets
 * recorded: checks each line belongs to the order, the quantity is a whole
 * number ≥ 1 and doesn't exceed what's still unreturned, and prices it at
 * what was charged (audit A1).
 *
 * `clamp` is for the MercadoPago refund once the money is already back: under
 * the lock, a line someone else returned in the meantime is trimmed to what's
 * left instead of failing a refund MP already made.
 */
export function resolveRefundItems(
  lines: RefundableOrderLine[],
  returnedByItem: Map<string, number>,
  selections: OrderRefundItemSelection[],
  { clamp = false }: { clamp?: boolean } = {},
): ResolvedRefundItem[] {
  const lineById = new Map(lines.map((line) => [line.id, line]))
  const seen = new Set<string>()
  const resolved: ResolvedRefundItem[] = []

  for (const selection of selections) {
    if (seen.has(selection.orderItemId) || !Number.isInteger(selection.quantity) || selection.quantity < 1) {
      throw refundItemsError(ORDER_ERROR_MESSAGES.REFUND_ITEMS_INVALID)
    }
    seen.add(selection.orderItemId)

    const line = lineById.get(selection.orderItemId)
    if (!line) throw refundItemsError(ORDER_ERROR_MESSAGES.REFUND_ITEM_NOT_IN_ORDER)

    const remaining = Math.max(0, line.quantity - (returnedByItem.get(line.id) ?? 0))
    let quantity = selection.quantity
    if (quantity > remaining) {
      if (!clamp) {
        throw refundItemsError(ORDER_ERROR_MESSAGES.REFUND_ITEM_QUANTITY_EXCEEDED, {
          product: line.name,
          remaining,
        })
      }
      quantity = remaining
    }
    if (quantity === 0) continue

    resolved.push({
      orderItemId: line.id,
      variantId: line.variantId,
      branchId: line.branchId,
      quantity,
      amount: computeRefundLineAmount(line.lineTotal, line.quantity, quantity),
    })
  }

  return resolved
}
