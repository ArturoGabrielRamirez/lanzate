
import type { PosCheckoutMode, PosFulfillmentType, PosOrderResult } from '@/features/sales/types/order-creation.types'
import type { CartItem, PosBranch, PosStore } from '@/features/sales/types/pos.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

/** POS-safe variant of BranchPaymentMethodRow — excludes internalNote. */
export type PosPaymentMethodRow = Omit<BranchPaymentMethodRow, 'internalNote'>

import type { useTranslations } from 'next-intl'

// All six payment methods from the OrderPaymentMethod enum
export type CheckoutPaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'MERCADOPAGO' | 'OTHER' | 'ACCOUNT'

/**
 * One choice in the POS payment list: a method name, or the customKey of a
 * custom "Otro" method (paymentMethodKey) — so each custom method is its own
 * choice (sales-bajo-custom-method-surcharge.md).
 */
export type PaymentMethodKey = string

export interface PosCheckoutFormDialogProps {
  cartItems: CartItem[]
  storeId: string
  branchId: string
  /** Server cart preview (or local estimate) — source of every amount in the checkout. */
  pricing: import('@/features/sales/types/pos-cart-pricing.types').PosCartPricingState
  /** `result` is absent when the sale was queued (offline or no server answer). */
  onSuccess: (result?: PosOrderResult) => void
  onClearCart?: () => void
}

export interface PosCheckoutFormContentProps {
  cartItems: CartItem[]
  storeId: string
  branchId: string
  /** Server cart preview (or local estimate) — source of every amount in the checkout. */
  pricing: import('@/features/sales/types/pos-cart-pricing.types').PosCartPricingState
  /** `result` is absent when the sale was queued (offline or no server answer). */
  onSuccess: (result?: PosOrderResult) => void
  onClearCart?: () => void
}

export interface CheckoutSuccessOverlayProps {
  result: PosOrderResult
  onClose: () => void
}

export interface CheckoutConfirmViewProps {
  /** Order total (server preview): products after discounts + tax + shipping. */
  orderTotal: number
  /** Payment-method surcharges of the payment rows (point 14) — added to orderTotal. */
  surchargeTotal: number
  cartItems: CartItem[]
  /** Set when the customer picks up at another branch (M3). */
  pickupBranchName?: string | null
  isSubmitting: boolean
  onConfirm: () => void
  onBack: () => void
}

export interface CheckoutPaymentRow {
  id: string
  method: CheckoutPaymentMethod
  /** Custom "Otro" method of this row (its customKey) and the name shown — only with OTHER. */
  customKey?: string
  customLabel?: string
  amount: string // string for controlled input binding
  mpPaymentId?: string
  /** QR that collected this payment — traceability only, forwarded to the server as-is. */
  mpPreferenceId?: string
}

export interface CheckoutDeliveryAddress {
  street: string
  city: string
  state: string
  zipCode: string
  country: string
  notes: string
}

export interface PosCheckoutFormState {
  // Step 1 — Orden
  checkoutMode: PosCheckoutMode
  customerName: string
  customerEmail: string
  customerPhone: string
  notes: string

  // Step 2 — Pago
  payments: CheckoutPaymentRow[]

  // Step 3 — Entrega
  fulfillmentType: PosFulfillmentType
  scheduledFor: string // ISO datetime string, empty = immediate
  pickupBranchId: string // empty = same branch as POS
  deliveryAddress: CheckoutDeliveryAddress
}

export interface BalanceBarProps {
  allocatedTotal: number
  /** Order total (server preview): products after discounts + tax + shipping. */
  orderTotal: number
  modeAllowsPartial: boolean
  modeRequiresPayment: boolean
  t: ReturnType<typeof useTranslations>
}

/** State of the checkout's payment-methods request (spec 4.6): offline = no answer, error = the server answered with an error. */
export type PosMethodsStatus = 'loading' | 'ready' | 'error' | 'offline'

export interface CheckoutSingleStepProps {
  /** Order total (server preview): products after discounts + tax + shipping. */
  orderTotal: number
  storeId: string
  /** Active branches of the store (pickup-branch selector). */
  branches: PosBranch[]
  /** The till's branch. */
  branchId: string
  showDeliveryError: boolean
  /** The cart has digital products: the buyer's email is asked for (fase 6 of sales-digital-delivery-plan.md). */
  hasDigital?: boolean
  /** Every line is digital: no pickup, delivery, date or address to choose. */
  allDigital?: boolean
  /** null = loading; [] = no methods configured (blocks checkout); [...] = configured methods. */
  branchPaymentMethods?: BranchPaymentMethodRow[] | null
  checkoutSettings?: CheckoutSettingsRow | null
  /** State of the methods request; `error` and `offline` show a notice with a retry. */
  methodsStatus: PosMethodsStatus
  /** The POS shows data saved on the device (no connection): a Mercado Pago payment cannot be confirmed, the checkout says so. */
  usingSavedData?: boolean
  /** Asks for the methods again (the notice's "Reintentar"). */
  onRetryMethods: () => void
  selectedStore?: PosStore
  mpFeeRate?: number
  onClearCart?: () => void
  onMpQrPaid?: (mpPaymentId?: string, mpPreferenceId?: string) => void
}

export interface CheckoutContextBarProps {
  branches: PosBranch[]
  values: PosCheckoutFormState
  setValues: (partial: Partial<PosCheckoutFormState>) => void
  t: ReturnType<typeof useTranslations>
}

export interface MapCheckoutFormToOrderInputParams {
  formState: PosCheckoutFormState
  cartItems: CartItem[]
  storeId: string
  branchId: string
  clientReferenceId: string
  posDeviceId: string
  /** Total the cashier saw (server preview) — compared by the server, never charged. */
  expectedTotal: number
}

/**
 * POS config flags derived from BranchPaymentMethodRow for a specific method.
 * Controls what the seller sees during checkout for this method.
 */
export interface PosMethodConfig {
  showCard: boolean;
  showShareButtons: boolean;
  showQr: boolean;
}

/**
 * Props for the PaymentCollectionCard component rendered in the POS checkout.
 * Uses the POS-safe row type (internalNote excluded).
 */
export interface PaymentCollectionCardProps {
  method: 'TRANSFER' | 'MERCADOPAGO';
  data: PosPaymentMethodRow | undefined;
  isVisible: boolean;
  posConfig: PosMethodConfig;
  amount?: number;
}
