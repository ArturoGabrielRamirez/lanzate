
import type { ExpiryStatus } from '@/features/product-expiry/types'
import { type TERMINAL_PAYMENT_STATUSES } from '@/features/sales/constants/pos-order'
import type { PosCheckoutMode, PosFulfillmentType } from '@/features/sales/types/order-creation.types'

import type { Dispatch, SetStateAction } from 'react'

export type PosCustomerRequirement = 'NONE' | 'OPTIONAL' | 'REQUIRED'
export type PosNotesRequirement = 'NONE' | 'OPTIONAL' | 'REQUIRED'

/** Augmented Navigator type for the Keyboard Lock API (Chrome/Edge only). */
export type NavWithKeyboard = Navigator & {
  keyboard?: {
    lock(keyCodes?: string[]): Promise<void>
    unlock(): void
  }
}

/**
 * POS Store
 *
 * Minimal store projection used throughout the POS UI.
 * Kept lightweight - only what the POS needs to display and route.
 * Payment methods are branch-level and fetched separately when a branch is selected.
 */
export interface PosStore {
  id: string
  name: string
  subdomain: string
  logoUrl: string | null
  taxRate: number
  defaultFulfillmentType: PosFulfillmentType
  defaultCheckoutMode: PosCheckoutMode
  depositDefaultPercent: number
  showProductCost: boolean
  notesRequirement: PosNotesRequirement
  customerRequirement: PosCustomerRequirement
  mpFeeRate: number
  // Without it the POS has no dynamic QR and shows the manual MP data (M21)
  isMpConnected: boolean
}

export interface PosBranch {
  id: string
  name: string
  isMain: boolean
  supportsDelivery: boolean
  supportsPickup: boolean
}

export interface CartItem {
  id: string
  productId: string
  variantId: string
  name: string
  price: number
  cost: number
  quantity: number
  imageUrl?: string
  outOfStock?: boolean
  /** Resolved effective price from the applied sale event(s) — undefined when no event applies */
  eventPrice?: number
  /** Display name of the applied sale event(s), joined with " + " when chained (D1) */
  activeEventName?: string
  /** Ids of the applied sale events — sent to the server as expectedSaleEventIds */
  saleEventIds?: string[]
  /** Computed expiry status from the nearest batch — only set when product tracks expiry */
  expiryStatus?: ExpiryStatus
  /** Combined product+variant stock control — false means unlimited. */
  trackInventory?: boolean
  /**
   * Units sellable without asking at the branch (point 11) — undefined until the
   * availability lookup answers. Quantities above it come from expired lots.
   */
  availableStock?: number
  /** Extra units from expired lots, sellable only with the cashier's confirmation. */
  expiredStock?: number
  /** A digital product (sales-digital-delivery-plan.md, fase 6): one per sale, sent by email. */
  isDigital?: boolean
}

export interface PosLastOrderDrawerRow {
  id: string
  saleNumber: number
  total: number
  currency: string
  lifecycleStatus: string
  paymentStatus: string
  /** Distinct methods of the CAPTURED payments, in payment order (point 13) — a custom "Otro" method by its key. */
  paymentMethods: string[]
  /** Name of each custom method in paymentMethods, by key (sales-bajo-custom-method-surcharge.md). */
  customMethodLabels: Record<string, string>
  createdAt: string
}

export type PaymentMethodsDescription =
  | { kind: 'none' }
  | { kind: 'methods'; methods: string[] }
  | { kind: 'mixed'; count: number }

export interface PosVariantResult {
  variantId: string
  productId: string
  productName: string
  sku: string
  price: number
  cost: number
  /** Campaign price from the single price rule — undefined when no campaign applies */
  eventPrice?: number
  /** Name of the campaign driving eventPrice */
  activeEventName?: string
  /** Units the POS can sell: available + expired (or raw branch stock if the lookup failed). */
  totalStock: number
  /** Units from expired lots included in totalStock (point 11). */
  expiredStock?: number
  /** Combined product+variant "Stock ilimitado" check — see isVariantInventoryTracked. */
  trackInventory: boolean
  imageUrl: string | null
  variantLabel: string | null
  /** A digital product (Product.isDigital): one per sale, and the sale needs the buyer's email. */
  isDigital: boolean
  /**
   * The stock comes from the catalog saved on the device (no connection), not from the server: it may be old, so it
   * is shown but never used to refuse a sale (the server re-checks when the sale uploads).
   */
  isStockFromSaved?: boolean
}

export interface PosTopProduct {
  productId: string
  productName: string
  imageUrl: string | null
  totalSold: number
}

export interface ProductThumbProps {
  imageUrl: string | null
  name: string
}

export interface PosTopProductsProps {
  storeId: string
  subdomain: string
  onProductClick?: (productName: string) => void
  /** False until the POS is ready to sell (`useDeferredReady`): no request yet. Defaults to true. */
  enabled?: boolean
}

export interface PosLastOrder {
  id: string
  saleNumber: number
  customerName: string | null
  total: number
  currency: string
  lifecycleStatus: string
  paymentStatus: string
  channel: string
  itemCount: number
  createdAt: string
}

export interface PosLastOrdersProps {
  storeId: string
  subdomain: string
  onViewMore: () => void
  /** The POS's open shift, only to reload when it changes (the server decides the scope). */
  cashShiftId?: string | null
  /** False until the POS is ready to sell (`useDeferredReady`): no request yet, the skeleton shows. Defaults to true. */
  enabled?: boolean
}

/** The store part of the POS context selector (`usePosStoreChoice`). */
export interface PosStoreChoice {
  status: 'loading' | 'empty' | 'none' | 'ready'
  stores: PosStore[]
  current: PosStore | null
  choose: (store: PosStore) => void
}

/** The branch part of the POS context selector (`usePosBranchChoice`). */
export interface PosBranchChoice {
  /** `hidden`: no store chosen yet. */
  status: 'hidden' | 'loading' | 'ready'
  branches: PosBranch[]
  current: PosBranch | null
  /** An open shift fixes the branch: its register and branch, else null. */
  lockedBy: { register: string; branchName: string } | null
  choose: (branch: PosBranch) => void
}
export type TerminalPaymentStatus = typeof TERMINAL_PAYMENT_STATUSES[number]

/**
 * Selected Store Context
 *
 * Shape of the SelectedStoreContext used throughout the POS.
 */
export interface SelectedStoreContextType {
  selectedStore: PosStore | null
  setSelectedStore: (store: PosStore) => void
  isLoadingStore: boolean
  setIsLoadingStore: (value: boolean) => void
}

export interface UsePosBarcodeHandlerParams {
  storeId: string | undefined
  isCheckoutOpen: boolean
  /** "Obligatorio" without a shift (cash registers §6.1): a scan only warns, the cart is hidden */
  isSaleBlocked?: boolean
  setCartItems: Dispatch<SetStateAction<CartItem[]>>
  setQuery: (query: string) => void
}

/** Whether the store's active branches finished loading (`usePosBranchesState`). */
export type PosBranchesStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface UsePosBranchesStateResult {
  branches: PosBranch[]
  status: PosBranchesStatus
  /** Loads the branches again (after an `error`). */
  reload: () => void
}

/** What `pickPosBranch` chooses from (cash registers spec §6.1). */
export interface PickPosBranchInput {
  /** The store's active branches, as the selector loaded them */
  branches: PosBranch[]
  /** Branch of the person's open shift: the POS is pinned to it */
  shiftBranchId?: string | null
  /** Branch already selected on this screen */
  currentBranchId?: string | null
  /** Branch remembered in localStorage for this person and store */
  rememberedBranchId?: string | null
}

/** What `pickPosStore` chooses from (the store the POS opens in). */
export interface PickPosStoreInput {
  /** The person's POS stores, as the selector loaded them */
  stores: PosStore[]
  /** Store already selected on this screen (the selector remounts in fullscreen) */
  currentStoreId?: string | null
  /** Store remembered in localStorage for this person */
  rememberedStoreId?: string | null
}

export interface SelectedBranchContextType {
  selectedBranch: PosBranch | null
  setSelectedBranch: (branch: PosBranch | null) => void
  isLoadingBranch: boolean
  setIsLoadingBranch: (value: boolean) => void
}
