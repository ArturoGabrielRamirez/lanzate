/**
 * Order Totals Types
 *
 * Input/output of computeOrderTotals — the single totals calculator shared by
 * the POS (screen + server) and the storefront. All amounts are in pesos;
 * the calculator works in integer cents internally.
 */

export interface OrderTotalsLineInput {
  /** Caller's line identifier (e.g. variantId), echoed back in the output. */
  key: string
  /** Regular price per unit (ProductVariant.price). */
  listPrice: number
  /** Final price per unit after campaigns (see computeEffectivePrice). */
  effectivePrice: number
  quantity: number
}

export interface ShippingTotalInput {
  fulfillmentType: string
  /** Products amount after discounts — the free-shipping threshold is measured against it. */
  netSubtotal: number
  branchFlatRate: number | null
  branchFreeAbove: number | null
  storeFlatRate: number | null
  storeFreeAbove: number | null
}

export interface ComputeOrderTotalsInput {
  lines: OrderTotalsLineInput[]
  /** Store tax rate as a percentage (0–100). Applied on products only, never on shipping. */
  taxRate: number
  shipping: Omit<ShippingTotalInput, 'netSubtotal'>
  /** Minimum products amount (after discounts). null = no minimum. */
  minimumOrderAmount: number | null
}

export interface OrderTotalsLine extends OrderTotalsLineInput {
  /** listPrice × quantity */
  lineGross: number
  /** (listPrice − effectivePrice) × quantity */
  lineDiscount: number
  /** effectivePrice × quantity */
  lineNet: number
}

export interface OrderTotals {
  lines: OrderTotalsLine[]
  /** Σ list price × quantity (before discounts). */
  subtotal: number
  /** Σ (list − final) × quantity. */
  discountTotal: number
  /** subtotal − discountTotal: what the products cost. */
  netSubtotal: number
  taxTotal: number
  shippingTotal: number
  /** netSubtotal + taxTotal + shippingTotal — exact, never rounded. */
  total: number
  /** True when a minimum is configured and netSubtotal does not reach it. */
  belowMinimum: boolean
}
