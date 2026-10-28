import type { CartItem } from '@/features/sales/types'
import type { ExpiredCartLine } from '@/features/sales/types/order-stock.types'

/**
 * Get Expired Cart Lines
 *
 * Cart items whose quantity goes past the units in good lots, so part of them
 * would come from expired lots (point 11) — what the POS shows on the item
 * ("incluye N vencidas") and asks the cashier to confirm before charging.
 * Items whose availability is still unknown or unlimited are skipped; the
 * server re-checks and rejects with EXPIRED_CONFIRMATION_REQUIRED if needed.
 */
export function getExpiredCartLines(items: CartItem[]): ExpiredCartLine[] {
  return items.flatMap((item) => {
    if (!item.trackInventory || item.availableStock === undefined) return []
    const count = item.quantity - item.availableStock
    return count > 0 ? [{ variantId: item.variantId, name: item.name, count }] : []
  })
}
