/**
 * Cart Types
 *
 * Types for the storefront cart context, state, and component props.
 * All prop types for cart-related components live here (never inline).
 */

// ── Cart item ─────────────────────────────────────────────────────────────────

export interface CartItem {
  variantId: string
  productId: string
  quantity: number
  /** Price snapshot captured at the moment the item was added to the cart. */
  unitPrice: number
  productName: string
  imageUrl: string | null
}

// ── Cart state ────────────────────────────────────────────────────────────────

export interface CartState {
  items: CartItem[]
  selectedBranchId: string | null
  selectedFulfillmentType: 'PICKUP' | 'DELIVERY' | null
}

// ── Mutations ─────────────────────────────────────────────────────────────────

export interface CartMutations {
  addItem: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => void
  removeItem: (variantId: string) => void
  updateQuantity: (variantId: string, quantity: number) => void
  clearCart: () => void
  setBranch: (branchId: string | null) => void
  setFulfillmentType: (type: 'PICKUP' | 'DELIVERY' | null) => void
}

// ── Context value ─────────────────────────────────────────────────────────────

export interface CartContextValue extends CartState, CartMutations {
  isOpen: boolean
  openCart: () => void
  closeCart: () => void
}

// ── Component props ───────────────────────────────────────────────────────────

export interface CartContextProviderProps {
  storeId: string
  children: React.ReactNode
}

export interface AddToCartVariantProps {
  variantId: string
  productId: string
  unitPrice: number
  productName: string
  imageUrl: string | null
}

export interface AddToCartButtonProps {
  variant: AddToCartVariantProps | null
  branchId: string | null
  storeId: string
}

export interface CartHeaderButtonProps {
  className?: string
}

export interface CartDrawerProps {
  subdomain: string
}

export interface ProductAddToCartSectionProps {
  variants: import('@/features/products/types/product-detail.types').VariantWithRelations[]
  storeId: string
  branchId: string | null
}
