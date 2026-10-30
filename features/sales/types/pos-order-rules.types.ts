/**
 * POS Order Rules Types
 *
 * Inputs/outputs of the pure rules the POS server applies when confirming a sale:
 * payment validation, price-change detection, offline marker resolution and
 * payment-method checks. Amounts are in pesos; the rules compare in cents.
 */

import type { PosCheckoutMode } from '@/features/sales/types/order-creation.types'
import type { SurchargeConfigByMethod } from '@/features/sales/types/order-totals.types'

export type PosPaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER' | 'ACCOUNT' | 'MERCADOPAGO'

export interface PosPaymentInput {
  method: PosPaymentMethod
  amount: number
  mpPaymentId?: string
  /** QR that collected this payment — descriptive only, not re-verified (point B). */
  mpPreferenceId?: string
  /** Set only once verifyPosMpPaymentsService confirmed the payment (point B). */
  mpStatus?: string
  mpStatusDetail?: string | null
  mpExternalReference?: string | null
}

/** Cash change kept apart from the captured amount. */
export type PosPaymentChangeMetadata = {
  tendered: number
  change: number
}

export interface ValidatedPosPayment extends PosPaymentInput {
  metadata?: PosPaymentChangeMetadata
  /** Part of `amount` that is the method's surcharge (point 14) — only when > 0. */
  surchargeAmount?: number
}

/** Something an offline replay did not satisfy — recorded instead of rejecting the sale. */
export type OfflineSaleWarning =
  | { code: 'PAYMENT_SHORT'; missing: number }
  | { code: 'PAYMENT_OVER_NON_CASH'; excess: number }
  | { code: 'PRICE_DIFFERENCE'; productName: string; expected: number; charged: number }
  | { code: 'TOTAL_DIFFERENCE'; expected: number; charged: number }
  | { code: 'BELOW_MINIMUM'; minimum: number }
  | { code: 'METHOD_NOT_ENABLED'; method: string }
  | { code: 'QUEUED_TOO_OLD'; queuedAt: string }
  | { code: 'PRODUCT_UNAVAILABLE'; productName: string }
  | { code: 'SURCHARGE_DIFFERENCE'; expected: number; charged: number }
  | { code: 'MP_NOT_VERIFIED'; mpPaymentId: string; reason: string }
  | { code: 'PICKUP_BRANCH_UNAVAILABLE' }

export interface ValidatePosPaymentsInput {
  checkoutMode: PosCheckoutMode
  total: number
  payments: PosPaymentInput[]
  /** Offline replays record warnings instead of throwing. */
  offline: boolean
  /** Payment-method surcharges of the branch (point 14); none when omitted. */
  surcharges?: SurchargeConfigByMethod
}

export interface ValidatePosPaymentsResult {
  payments: ValidatedPosPayment[]
  warnings: OfflineSaleWarning[]
  /** Σ surchargeAmount of the validated payments. */
  surchargeTotal: number
}

export interface PriceCheckLine {
  key: string
  productName: string
  listPrice: number
  effectivePrice: number
  quantity: number
  /** Campaigns applied by the server now (empty when none). */
  saleEventIds: string[]
  /** Unit price the cashier saw — comparison only, never charged. */
  expectedUnitPrice?: number
  /** Campaigns the cashier saw applied to this line, if known. */
  expectedSaleEventIds?: string[]
}

export interface DetectPriceChangesInput {
  lines: PriceCheckLine[]
  /** Total the cashier saw — comparison only. */
  expectedTotal?: number
  total: number
}

export interface PriceDifference {
  key: string
  productName: string
  expected: number
  charged: number
}

export interface DetectPriceChangesResult {
  kind: 'PROMO_ENDED' | 'PRICES_CHANGED' | null
  differences: PriceDifference[]
}

export interface OfflineMoment {
  /** True when the sale comes from the offline queue. */
  offline: boolean
  /** Moment campaigns are evaluated at. */
  at: Date
  /** Valid moment the sale happened offline, or null. */
  queuedAt: Date | null
  /** The marker is older than the replay window — campaigns evaluated at now. */
  tooOld: boolean
}

export interface CheckPaymentMethodsAllowedInput {
  payments: Array<{ method: string }>
  /** Enabled methods configured for the sale's branch (or the main branch). */
  branchMethods: Array<{ method: string; isEnabled: boolean }>
  fiadoEnabled: boolean
  multiplePaymentsEnabled: boolean
}
