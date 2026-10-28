import type { CartItem } from '@/features/sales/types'
import type { OrderTotals } from '@/features/sales/types/order-totals.types'
import type { EstimatePosCartTotalsInput, PosCartPreview } from '@/features/sales/types/pos-cart-pricing.types'
import { computeOrderTotals } from '@/features/sales/utils/compute-order-totals'

/**
 * Apply Preview To Cart
 *
 * Copies the server-priced lines of a cart preview onto the cart, so the cart
 * shows exactly what the server will charge: list price, campaign price,
 * campaign name and id. A campaign the server no longer applies is cleared.
 * Lines not present in the preview are returned untouched.
 */
export function applyPreviewToCart(cartItems: CartItem[], preview: PosCartPreview): CartItem[] {
  const byVariant = new Map(preview.lines.filter((l) => l.variantId).map((l) => [l.variantId as string, l]))

  return cartItems.map((item) => {
    const line = byVariant.get(item.variantId)
    if (!line) return item

    return {
      ...item,
      price: line.listPrice,
      eventPrice: line.saleEventId ? line.effectivePrice : undefined,
      activeEventName: line.saleEventId ? (line.eventName ?? undefined) : undefined,
      saleEventId: line.saleEventId ?? undefined,
    }
  })
}

/**
 * Estimate POS Cart Totals
 *
 * Local estimate with the same calculator the server uses, for the moment the
 * preview is loading or cannot be reached (offline): last known campaign price
 * per line, the store tax rate and the shipping from the last preview.
 */
export function estimatePosCartTotals({
  cartItems,
  taxRate,
  lastShippingTotal,
  minimumOrderAmount,
}: EstimatePosCartTotalsInput): OrderTotals {
  return computeOrderTotals({
    lines: cartItems.map((item) => ({
      key: item.id,
      listPrice: item.price,
      effectivePrice: item.eventPrice ?? item.price,
      quantity: item.quantity,
    })),
    taxRate,
    // The screen does not know branch rates: reuse the last shipping the server returned
    shipping: {
      fulfillmentType: lastShippingTotal > 0 ? 'DELIVERY' : 'PICKUP',
      branchFlatRate: lastShippingTotal > 0 ? lastShippingTotal : null,
      branchFreeAbove: null,
      storeFlatRate: null,
      storeFreeAbove: null,
    },
    minimumOrderAmount,
  })
}
