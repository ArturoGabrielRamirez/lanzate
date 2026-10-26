import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type {
  PosCartPricing,
  PosCartPricingItem,
  PricedPosCartLine,
  PricePosCartInput,
} from '@/features/sales/types/pos-cart-pricing.types'
import { computeOrderTotals } from '@/features/sales/utils/compute-order-totals'

/**
 * Price POS Cart Service
 *
 * Single place where a POS cart gets its prices and totals. Used by:
 * - the sale transaction (createPosOrderTransaction), inside its tx;
 * - the cart preview the screen shows (previewPosCartService).
 * So what the cashier sees and what the server charges can never diverge.
 *
 * 1. Each variant line → list + campaign price (resolveEffectivePricesBatch:
 *    store-scoped, campaigns evaluated at `at`). Items without variant use
 *    customUnitPrice and never take campaigns.
 * 2. computeOrderTotals with the store tax, branch → store shipping and the
 *    minimum order (not applied to quotes).
 *
 * @throws Error(NOT_FOUND) when a variant does not belong to the store
 */
export async function pricePosCartService<TItem extends PosCartPricingItem>({
  storeId,
  items,
  fulfillmentType,
  checkoutMode,
  branchFlatRate,
  branchFreeAbove,
  context,
  at,
  tx,
}: PricePosCartInput<TItem>): Promise<PosCartPricing<TItem>> {
  const resolvedPrices = await resolveEffectivePricesBatch(
    items.flatMap((i) => (i.variantId ? [{ variantId: i.variantId, productId: i.productId }] : [])),
    storeId,
    { tx, at },
  )

  const lines: PricedPosCartLine<TItem>[] = items.map((item) => {
    if (item.variantId) {
      const resolved = resolvedPrices.get(item.variantId)
      if (!resolved) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
      return {
        item,
        listPrice: resolved.listPrice,
        effectivePrice: resolved.effectivePrice,
        saleEventId: resolved.saleEventId,
        eventName: resolved.eventName,
      }
    }
    // Custom item (precio libre) — no catalog price, no campaign
    if (item.customUnitPrice == null) {
      throw new Error(`customUnitPrice is required for item without variantId (productId: ${item.productId})`)
    }
    return { item, listPrice: item.customUnitPrice, effectivePrice: item.customUnitPrice, saleEventId: null, eventName: null }
  })

  const totals = computeOrderTotals({
    lines: lines.map((line, index) => ({
      key: String(index),
      listPrice: line.listPrice,
      effectivePrice: line.effectivePrice,
      quantity: line.item.quantity,
    })),
    taxRate: context.taxRate,
    shipping: {
      fulfillmentType,
      branchFlatRate,
      branchFreeAbove,
      storeFlatRate: context.settings.shippingFlatRate,
      storeFreeAbove: context.settings.shippingFreeAbove,
    },
    // Quotes are not sales yet — the minimum does not apply to them
    minimumOrderAmount: checkoutMode === 'QUOTE' ? null : context.settings.minimumOrderAmount,
  })

  return { lines, totals }
}
