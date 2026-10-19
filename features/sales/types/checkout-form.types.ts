
import type { PosCheckoutMode, PosFulfillmentType, PosOrderResult } from '@/features/sales/types/order-creation.types'
import type { CartItem, PosBranch, PosStore } from '@/features/sales/types/pos.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

/** POS-safe variant of BranchPaymentMethodRow — excludes internalNote. */
export type PosPaymentMethodRow = Omit<BranchPaymentMethodRow, 'internalNote'>

import type { useTranslations } from 'next-intl'

// All six payment methods from the OrderPaymentMethod enum
export type CheckoutPaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'MERCADOPAGO' | 'OTHER' | 'ACCOUNT'

export interface PosCheckoutFormDialogProps {
  cartItems: CartItem[]
  storeId: string
  branchId: string
  taxRate: number
  onSuccess: (result?: PosOrderResult) => void
  onClearCart?: () => void
}

export interface PosCheckoutFormContentProps {
  cartItems: CartItem[]
  storeId: string
  branchId: string
  taxRate: number
  onSuccess: (result?: PosOrderResult) => void
  onClearCart?: () => void
}

export interface CheckoutSuccessOverlayProps {
  result: PosOrderResult
  onClose: () => void
}

export interface CheckoutConfirmViewProps {
  cartTotal: number
  cartItems: CartItem[]
  isSubmitting: boolean
  onConfirm: () => void
  onBack: () => void
}

export interface CheckoutPaymentStepProps {
  cartTotal: number
  /** Enabled payment methods for this branch. When empty, all methods are shown as fallback. */
  branchPaymentMethods?: BranchPaymentMethodRow[]
}

export interface CheckoutFulfillmentStepProps {
  storeId: string
}

export interface CheckoutPaymentRow {
  id: string
  method: CheckoutPaymentMethod
  amount: string // string for controlled input binding
  mpPaymentId?: string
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
  quoteExpiresAt: string // ISO date string, only relevant for QUOTE mode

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
  cartTotal: number
  taxTotal?: number
  shippingTotal?: number
  modeAllowsPartial: boolean
  modeRequiresPayment: boolean
  t: ReturnType<typeof useTranslations>
}

export interface CheckoutSingleStepProps {
  cartTotal: number
  taxTotal: number
  shippingTotal: number
  storeId: string
  showDeliveryError: boolean
  /** null = loading; [] = no methods configured (blocks checkout); [...] = configured methods. */
  branchPaymentMethods?: BranchPaymentMethodRow[] | null
  checkoutSettings?: CheckoutSettingsRow | null
  selectedStore?: PosStore
  mpFeeRate?: number
  onClearCart?: () => void
  onMpQrPaid?: (mpPaymentId?: string) => void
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
  shippingTotal: number
  taxRate: number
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
