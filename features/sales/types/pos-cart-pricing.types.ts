/**
 * POS Cart Pricing Types
 *
 * Shared pricing of a POS cart — used by the sale transaction and by the cart
 * preview the screen shows, so both always produce the same numbers.
 */

import type { PrismaTransactionClient } from '@/features/global/types'
import type { AppliedSaleEvent } from '@/features/sale-events/types'
import type { OrderFulfillmentType, PosFulfillmentType, PosOrderContext } from '@/features/sales/types/order-creation.types'
import type { OrderTotals } from '@/features/sales/types/order-totals.types'

/** Minimal line needed to price a cart. */
export interface PosCartPricingItem {
  variantId: string
  /** The variant's real product — the server overwrites whatever the client sent (point 12). */
  productId: string
  quantity: number
  /** Set by the server (resolveOrderLinesData / getDigitalVariantIdsData), never by the client: digital lines pay no shipping (fase 2). */
  isDigital?: boolean
}

export interface PricePosCartInput<TItem extends PosCartPricingItem = PosCartPricingItem> {
  storeId: string
  items: TItem[]
  fulfillmentType: OrderFulfillmentType
  /** Delivery rates of the sale's branch. */
  branchFlatRate: number | null
  branchFreeAbove: number | null
  context: PosOrderContext
  /** Moment campaigns are evaluated at. */
  at: Date
  /**
   * Offline replay (M7 + M8): `at` is the sale's moment; a campaign no longer
   * running at `now` only prices a line the till applied it to
   * (honoredEventIdsByLine, same order as items).
   */
  offline?: { now: Date; honoredEventIdsByLine: string[][] }
  tx?: PrismaTransactionClient
}

export interface PricedPosCartLine<TItem extends PosCartPricingItem = PosCartPricingItem> {
  item: TItem
  listPrice: number
  effectivePrice: number
  /** Campaigns that priced the line, in order — two or more when chained (D1). */
  appliedEvents: AppliedSaleEvent[]
  saleEventIds: string[]
  /** Names joined with " + ". */
  eventName: string | null
}

export interface PosCartPricing<TItem extends PosCartPricingItem = PosCartPricingItem> {
  lines: PricedPosCartLine<TItem>[]
  totals: OrderTotals
}

export interface PreviewPosCartInput {
  storeId: string
  branchId: string
  items: PosCartPricingItem[]
  fulfillmentType: PosFulfillmentType
}

/** One priced cart line as returned to the POS screen. */
export interface PosCartPreviewLine {
  variantId: string | null
  productId: string
  listPrice: number
  effectivePrice: number
  saleEventIds: string[]
  eventName: string | null
}

export interface PosCartPreview {
  lines: PosCartPreviewLine[]
  totals: OrderTotals
  minimumOrderAmount: number | null
}

export interface GetPosVariantPricesInput {
  storeId: string
  items: Array<{ variantId: string; productId: string }>
}

/** Campaign price for one search result. */
export interface PosVariantPrice {
  listPrice: number
  effectivePrice: number
  saleEventIds: string[]
  eventName: string | null
}

export interface EstimatePosCartTotalsInput {
  cartItems: import('@/features/sales/types/pos.types').CartItem[]
  /** Store tax rate (0–100). */
  taxRate: number
  /** Shipping from the last server preview (the screen does not know branch rates). */
  lastShippingTotal: number
  minimumOrderAmount: number | null
}

/** What the POS screen does after the server rejects a sale. */
export interface PosOrderErrorAction {
  refreshPricing: boolean
  reloadPaymentMethods: boolean
  /** The screen's cash shift is stale (`CASH_SHIFT_CHANGED`, `CASH_SHIFT_OTHER_BRANCH`): reload it (stage 9). */
  reloadCashShift: boolean
  /** `REQUIRED` without a shift (`CASH_SHIFT_REQUIRED`): open the open-shift dialog (stage 9). */
  openCashShift: boolean
}

export interface UsePosCartPricingInput {
  storeId: string | undefined
  branchId: string | undefined
  cartItems: import('@/features/sales/types/pos.types').CartItem[]
  setCartItems: (updater: (prev: import('@/features/sales/types/pos.types').CartItem[]) => import('@/features/sales/types/pos.types').CartItem[]) => void
  fulfillmentType: PosFulfillmentType
  /** Store tax rate — only for the local estimate. */
  taxRate: number
  /** Store minimum order — only for the local estimate. */
  minimumOrderAmount: number | null
}

export interface PosCartPricingState {
  /** Server preview totals, or the local estimate while it loads / when it fails. */
  totals: OrderTotals
  /** The shown totals do not come from a preview of the current cart. */
  isStale: boolean
  /** The last preview attempt failed — totals are a local estimate. */
  isEstimated: boolean
  /** Re-price the cart from the server now (e.g. on checkout open or after a rejection). */
  refresh: () => Promise<PosCartPreview | null>
}
