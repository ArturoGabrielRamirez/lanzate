import type { CheckoutPaymentRow, PaymentMethodKey } from '@/features/sales/types/checkout-form.types'
import type { PosCheckoutMode } from '@/features/sales/types/order-creation.types'

/** Builds a single payment row of the method `key` covering `base` of the sale (surcharge included). */
export type BuildPaymentRow = (key: PaymentMethodKey, base: number) => CheckoutPaymentRow

export interface CalculateDepositPrefillInput {
  /** Mode of the previous run; `null` on the first run of the hook (mount or remount). */
  previousMode: PosCheckoutMode | null
  mode: PosCheckoutMode
  payments: CheckoutPaymentRow[]
  /** Sale total (server preview), without surcharges. */
  total: number
  /** Total of the previous run; `null` on the first run. */
  previousTotal: number | null
  /** Default deposit percent of the store (0-100); undefined/0 means "no prefill". */
  percent: number | undefined
  buildRow: BuildPaymentRow
  /** Base (without surcharge) of the last deposit the hook proposed or adopted. */
  lastProposal: number | null
  /** Entered "Reservar" with no rows: waiting for the automatic row. */
  pendingEntry: boolean
}

export interface DepositPrefillResult {
  /** New rows to write, or `null` when the rows are left alone. */
  payments: CheckoutPaymentRow[] | null
  lastProposal: number | null
  pendingEntry: boolean
}

export interface ResyncOpeningPaymentRowOptions {
  /** Mode the checkout was opened in. */
  mode: PosCheckoutMode
  percent: number | undefined
}
