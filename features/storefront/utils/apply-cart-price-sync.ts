import type { CartItem, CartPriceSync } from '@/features/storefront/types/cart.types'

function sameIds(a: string[] | undefined, b: string[]) {
  const current = a ?? []
  return current.length === b.length && current.every((id, i) => id === b[i])
}

/**
 * Applies server-resolved prices to the cart items. Returns the same array
 * (and the same item objects) when nothing changed, so a price check that
 * finds no difference doesn't re-render or re-run effects keyed on `items`.
 */
export function applyCartPriceSync(items: CartItem[], updates: CartPriceSync[]): CartItem[] {
  if (updates.length === 0) return items
  const updatesByVariant = new Map(updates.map((u) => [u.variantId, u]))

  let changed = false
  const next = items.map((item) => {
    const update = updatesByVariant.get(item.variantId)
    if (!update) return item
    if (
      item.unitPrice === update.unitPrice &&
      item.listPrice === update.listPrice &&
      (item.eventName ?? null) === update.eventName &&
      sameIds(item.saleEventIds, update.saleEventIds)
    ) {
      return item
    }
    changed = true
    return {
      ...item,
      unitPrice: update.unitPrice,
      listPrice: update.listPrice,
      eventName: update.eventName,
      saleEventIds: update.saleEventIds,
    }
  })

  return changed ? next : items
}
