/**
 * Sales Component Types
 *
 * Props interfaces for POS and sales-related components.
 */

import type { CheckoutMode, PosPaymentMethod } from '@/features/sales/types/order-management.types'
import type { CartItem, PosBranch, PosStorePaymentMethod, PosVariantResult } from '@/features/sales/types/pos.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

export interface PaymentRow {
  id: string
  method: PosPaymentMethod
  amount: string
}

export interface PosHeaderProps {
  isFullscreen: boolean
  onToggleFullscreen: () => void
}

export interface PosSearchBarProps {
  value: string
  onChange: (value: string) => void
}

export interface PosToolbarProps {
  onAction: (actionId: string) => void
}

export interface PosCheckoutFooterProps {
  cartItems: CartItem[]
  taxRate: number
  paymentMethods: PosStorePaymentMethod[]
  onCheckout: () => void
  onToolbarAction: (actionId: string) => void
}

export interface PosScanFabProps {
  onScan: (code: string) => void
}

export interface PosCartItemsProps {
  cartItems: CartItem[]
  onIncrease: (id: string) => void
  onDecrease: (id: string) => void
  onRemove: (id: string) => void
}

export interface PosSearchResultsProps {
  query: string
  results: PosVariantResult[]
  isPending: boolean
  onAddToCart: (variant: PosVariantResult) => void
  onClearSearch: () => void
}

export interface PaymentItemProps {
  cartTotal: number
  /** Enabled payment methods for this branch. When empty, all methods are shown as fallback. */
  branchPaymentMethods?: BranchPaymentMethodRow[]
}

export interface BranchItemProps {
  branches: PosBranch[]
}

export interface PosCheckoutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cartItems: CartItem[]
  onConfirm: (
    mode: CheckoutMode,
    payments: Array<{ method: PosPaymentMethod; amount: number }>
  ) => void
}
