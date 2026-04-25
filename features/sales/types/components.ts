/**
 * Sales Component Types
 *
 * Props interfaces for POS and sales-related components.
 */

import type { CheckoutMode, PosPaymentMethod } from '@/features/sales/types/order-management.types'
import type { CartItem, PosBranch, PosVariantResult } from '@/features/sales/types/pos.types'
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
  onScan?: () => void
}

export interface PosToolbarProps {
  onAction: (actionId: string) => void
}

export interface PosCheckoutFooterProps {
  cartItems: CartItem[]
  taxRate: number
  onCheckout: () => void
  onToolbarAction: (actionId: string) => void
}

export interface PosScanFabProps {
  onScan: (code: string) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export interface PosCartItemsProps {
  cartItems: CartItem[]
  selectedIndex?: number | null
  onSelectIndex?: (index: number) => void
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
  selectedIndex?: number | null
  onSelectIndex?: (index: number) => void
}

export interface PaymentItemProps {
  cartTotal: number
  /** Enabled payment methods for this branch. When empty, all methods are shown as fallback. */
  branchPaymentMethods?: BranchPaymentMethodRow[]
}

export interface BranchItemProps {
  branches: PosBranch[]
}

export interface AddressItemProps {
  showDeliveryError: boolean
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
