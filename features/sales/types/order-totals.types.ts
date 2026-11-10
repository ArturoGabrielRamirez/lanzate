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
  /**
   * A digital product (sales-digital-delivery-plan.md, fase 2): it isn't
   * shipped, so it doesn't count toward the free-shipping threshold, and an
   * order with only digital lines pays no shipping. Absent = physical.
   */
  isDigital?: boolean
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
  /**
   * Maximum products amount (after discounts), same base as the minimum.
   * Only the storefront passes it (online orders only); absent/null = none.
   */
  maximumOrderAmount?: number | null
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
  /** True when a maximum is configured and netSubtotal goes over it. */
  aboveMaximum: boolean
}

// ─── Payment-method surcharges (point 14) ─────────────────────────────────────

export interface SurchargeConfig {
  type: 'PERCENTAGE' | 'FIXED'
  /** Percentage (0–100) or fixed pesos, per BranchPaymentMethod.surchargeType. */
  value: number
}

/** Surcharge per payment method, keyed by paymentMethodKey (customKey ?? method); missing = no surcharge. */
export type SurchargeConfigByMethod = Partial<Record<string, SurchargeConfig>>

/** The BranchPaymentMethod fields the surcharge rule reads. */
export interface BranchMethodSurchargeSource {
  method: string
  customKey: string | null
  isEnabled: boolean
  surchargeType: 'PERCENTAGE' | 'FIXED'
  surchargeValue: number | string | { toString(): string }
}

export interface AllocatePaymentSurchargesInput {
  /** What the sale costs without surcharges (computeOrderTotals total, or the balance left). */
  base: number
  payments: Array<{ method: string; customKey?: string | null; amount: number }>
  surcharges: SurchargeConfigByMethod
}

export interface AllocatedPaymentSurcharges {
  rows: Array<{ surcharge: number; net: number }>
  surchargeTotal: number
  /** Σ what the rows cover of the base. */
  coveredBase: number
  /** Base still uncovered (never negative). */
  remainingBase: number
}
