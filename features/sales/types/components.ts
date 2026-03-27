/**
 * Sales Component Types
 *
 * Props interfaces for POS and sales-related components.
 */

import type { ProductListItem } from '@/features/products/types/product.types'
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

export interface PosCartItemsProps {
  cartItems: CartItem[]
  onIncrease: (id: string) => void
  onDecrease: (id: string) => void
  onRemove: (id: string) => void
}

export interface PosSearchResultsProps {
  results: ProductListItem[]
  isPending: boolean
  onAddToCart: (product: ProductListItem) => void
}
