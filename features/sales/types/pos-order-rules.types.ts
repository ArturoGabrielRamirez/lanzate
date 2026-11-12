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
  /** Custom "Otro" method (BranchPaymentMethod.customKey) — only with method OTHER. */
  customKey?: string
  /** Name the POS showed for that custom method — used only when the server can't find it anymore. */
  customLabel?: string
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
  /** Name of the custom method, as saved on the payment (labelCustomPayments). */
  methodLabel?: string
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
  // A digital product sold more than once in an offline sale (fase 2 of
  // sales-digital-delivery-plan.md): kept as charged, the buyer gets one download
  | { code: 'DIGITAL_QUANTITY_ADJUSTED'; productName: string }
  // An offline sale with digital products and no buyer email: the link goes out
  // once the store adds it ("Reenviar link")
  | { code: 'DIGITAL_EMAIL_MISSING' }
  | { code: 'CLOCK_AHEAD'; queuedAt: string }
  /** Units the system didn't have when the sale synced (M6) — the goods already left. */
  | { code: 'STOCK_SHORT'; productName: string; quantity: number }
  /** Units other orders had apartadas that this sale took (M6). */
  | { code: 'RESERVATIONS_UNCOVERED'; productName: string; quantity: number; saleNumbers: string[] }
  /** A "pagar después" sale while the store has it turned off (M17). */
  | { code: 'PAY_LATER_NOT_ENABLED' }
  /** A reservation with no seña while the store has "pagar después" turned off (M17). */
  | { code: 'RESERVATION_WITHOUT_DEPOSIT' }
  /** The offline sale carried a shift the server doesn't know, or one of another person (cash registers §4.0): it stays "sin caja". */
  | { code: 'CASH_SHIFT_UNKNOWN' }
  /** An employee's offline sale in a `REQUIRED` store carried no shift (cash registers §4.0): it stays "sin caja". */
  | { code: 'CASH_SHIFT_MISSING' }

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
  /** The sale's date: queuedAt inside the replay window, otherwise now (M7). */
  placedAt: Date
  /** The marker the device sent when it was ahead of the server by more than the tolerance (M7), else null. */
  clockAheadAt: Date | null
}

export interface CheckPayLaterAllowedInput {
  checkoutMode: PosCheckoutMode
  /** Payments that stand after validatePosPayments (a cash row that covers nothing is gone). */
  payments: Array<{ amount: number }>
  payLaterEnabled: boolean
  /** "Reservas" (M17 resto): off, RESERVED is rejected outright, with or without a seña. */
  reservationsEnabled: boolean
}

/** Which "pay later" rule a sale breaks (M17), or null. */
export type PayLaterViolation = 'PREORDER' | 'UNPAID' | 'RESERVED_WITHOUT_DEPOSIT' | 'RESERVED_DISABLED' | null

export interface CheckPaymentMethodsAllowedInput {
  payments: Array<{ method: string; customKey?: string | null; customLabel?: string | null }>
  /** Enabled methods configured for the sale's branch (or the main branch). */
  branchMethods: Array<{ method: string; customKey?: string | null; label?: string | null; isEnabled: boolean }>
  fiadoEnabled: boolean
  multiplePaymentsEnabled: boolean
  /**
   * Lets an OTHER without a custom key through even if the branch has no
   * standard "Otro" — an offline sale queued before the POS sent the key
   * (sales-bajo-custom-method-surcharge.md, decision 5).
   */
  allowUnkeyedOther?: boolean
}
