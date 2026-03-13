/**
 * Sales Component Types
 *
 * Props interfaces for POS and sales-related components.
 */

import type { CartItem } from '@/features/sales/types/pos.types'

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
  onCheckout: () => void
}

export interface PosScanFabProps {
  onScan: (code: string) => void
}
