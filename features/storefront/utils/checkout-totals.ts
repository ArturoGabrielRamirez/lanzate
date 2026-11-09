import type { OrderTotals } from '@/features/sales/types/order-totals.types'
import { computeOrderTotals } from '@/features/sales/utils/compute-order-totals'
import type { BuildStorefrontCheckoutTotalsInput } from '@/features/storefront/types/checkout.types'

/**
 * Build Storefront Checkout Totals
 *
 * Checkout summary numbers with the same calculator the server uses when it
 * creates the order: cart prices (already synced with the server on checkout
 * mount), store tax on products, the effective branch → store shipping rate and
 * the minimum / maximum order. If something changed since (a campaign ended), the server
 * detects it on confirm and rejects with PRICES_CHANGED / PROMO_ENDED.
 */
export function buildStorefrontCheckoutTotals({
  items,
  taxRate,
  fulfillmentType,
  shippingFlatRate,
  shippingFreeAbove,
  minimumOrderAmount,
  maximumOrderAmount,
}: BuildStorefrontCheckoutTotalsInput): OrderTotals {
  return computeOrderTotals({
    lines: items.map((item) => ({
      key: item.variantId,
      listPrice: item.listPrice ?? item.unitPrice,
      effectivePrice: item.unitPrice,
      quantity: item.quantity,
      // Not shipped: same rule as the server (fase 2 of sales-digital-delivery-plan.md)
      isDigital: item.isDigital,
    })),
    taxRate,
    shipping: {
      fulfillmentType: fulfillmentType ?? 'PICKUP',
      // Rates arrive already resolved branch → store
      branchFlatRate: shippingFlatRate,
      branchFreeAbove: shippingFreeAbove,
      storeFlatRate: null,
      storeFreeAbove: null,
    },
    minimumOrderAmount,
    maximumOrderAmount,
  })
}
