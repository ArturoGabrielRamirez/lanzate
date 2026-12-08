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
  /** Price snapshot captured at the moment the item was added to the cart. Reflects any active promo. */
  unitPrice: number
  productName: string
  sku: string
  imageUrl: string | null
  /** Name(s) of the SaleEvent(s) applied to unitPrice, joined with " + " when chained (D1). */
  eventName?: string | null
  /** Catalog price before any promo — shown struck through when it differs from unitPrice. */
  listPrice?: number
  /** Ids of the SaleEvents applied to unitPrice — sent to the server as expectedSaleEventIds. */
  saleEventIds?: string[]
}

/** One reconciled price, from a server-side revalidation against running SaleEvents. */
export interface CartPriceSync {
  variantId: string
  unitPrice: number
  listPrice: number
  eventName: string | null
  saleEventIds: string[]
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
  /** Reconciles unitPrice/eventName for the given variants against a fresh server read. */
  syncItemPrices: (updates: CartPriceSync[]) => void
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
  listPrice?: number
  productName: string
  sku: string
  imageUrl: string | null
}

export interface AddToCartButtonProps {
  variant: AddToCartVariantProps | null
  /** The selected variant's online availability (M25); null while none is selected. */
  availability: import('@/features/storefront/types/storefront-availability.types').StorefrontAvailability | null
  /** True until the live availability read lands — the cached one may be stale. */
  isLoading: boolean
}

export interface CartHeaderButtonProps {
  className?: string
}

export interface CartDrawerProps {
  subdomain: string
}

export interface ProductAddToCartSectionProps {
  variants: import('@/features/storefront/types/storefront.types').StorefrontVariant[]
  productName: string
  /** Resolves the store for the live availability read (M25). */
  subdomain: string
  /** Pre-selects this variant instead of defaulting to variants[0] — e.g. arriving via a variant card's `?variant=` link. */
  initialVariantId?: string
  /** Total likes of each variant on first paint (a variant with none is absent) */
  likeCounts?: Record<string, number>
}
