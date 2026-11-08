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
 * Single place where a cart gets its prices and totals. Used by:
 * - the sale transaction of both channels (createOrderTransaction, point 12), inside its tx;
 * - the POS cart preview the screen shows (previewPosCartService).
 * So what the cashier (or buyer) sees and what the server charges can never diverge.
 *
 * 1. Each line → list + campaign price (resolveEffectivePricesBatch:
 *    store-scoped, campaigns evaluated at `at`, matched against the variant's
 *    own product). Offline replays honor the campaigns the till applied to
 *    each line, even if paused or ended since (`offline`, M8).
 * 2. computeOrderTotals with the store tax, branch → store shipping and the
 *    minimum (and online maximum) order.
 *
 * @throws Error(NOT_FOUND) when a variant does not belong to the store
 */
export async function pricePosCartService<TItem extends PosCartPricingItem>({
  storeId,
  items,
  fulfillmentType,
  branchFlatRate,
  branchFreeAbove,
  context,
  at,
  offline,
  tx,
}: PricePosCartInput<TItem>): Promise<PosCartPricing<TItem>> {
  // Offline lines are keyed by position: each carries the campaigns its till applied
  const keyOf = (item: TItem, index: number) => (offline ? String(index) : item.variantId)
  const allHonored = offline ? Array.from(new Set(offline.honoredEventIdsByLine.flat())) : []
  const resolvedPrices = await resolveEffectivePricesBatch(
    items.map((i, index) => ({
      variantId: i.variantId,
      productId: i.productId,
      key: keyOf(i, index),
      honoredEventIds: offline?.honoredEventIdsByLine[index] ?? [],
    })),
    storeId,
    { tx, at, offline: offline ? { now: offline.now, honoredEventIds: allHonored } : undefined },
  )

  const lines: PricedPosCartLine<TItem>[] = items.map((item, index) => {
    const resolved = resolvedPrices.get(keyOf(item, index))
    if (!resolved) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    return {
      item,
      listPrice: resolved.listPrice,
      effectivePrice: resolved.effectivePrice,
      appliedEvents: resolved.appliedEvents,
      saleEventIds: resolved.saleEventIds,
      eventName: resolved.eventName,
    }
  })

  const totals = computeOrderTotals({
    lines: lines.map((line, index) => ({
      key: String(index),
      listPrice: line.listPrice,
      effectivePrice: line.effectivePrice,
      quantity: line.item.quantity,
      isDigital: line.item.isDigital,
    })),
    taxRate: context.taxRate,
    shipping: {
      fulfillmentType,
      branchFlatRate,
      branchFreeAbove,
      storeFlatRate: context.settings.shippingFlatRate,
      storeFreeAbove: context.settings.shippingFreeAbove,
    },
    minimumOrderAmount: context.settings.minimumOrderAmount,
    // Reported for every sale; only the storefront blocks on it (createOrderTransaction)
    maximumOrderAmount: context.settings.maximumOrderAmount,
  })

  return { lines, totals }
}
