/**
 * Sales Component Types
 *
 * Props interfaces for POS and sales-related components.
 */


import type { PaymentMethodKey, PosMethodsStatus } from '@/features/sales/types/checkout-form.types'
import type { OrderListItem } from '@/features/sales/types/order-listing.types'
import type { PosPaymentMethod } from '@/features/sales/types/order-management.types'
import type { CartItem, PosBranch, PosVariantResult } from '@/features/sales/types/pos.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

import type { ReactNode } from 'react'

export interface ChannelBadgeProps {
  channel: string;
}

export interface PaymentStatusBadgeProps {
  status: string;
}

export interface OrderFiltersProps {
  /** Controls before the main button, at the right end of the filter row (the orders / withdrawals switch). */
  trailing?: ReactNode;
  /** The page's main button, last in the row ("Nueva venta"). */
  primaryAction?: ReactNode;
}

export interface OrderCardRowProps {
  order: OrderListItem;
  subdomain: string;
  isSelected?: boolean;
}

export interface OrdersPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export interface OrderListContainerProps {
  orders: OrderListItem[];
  total: number;
  /** Effective page the server read. */
  page: number;
  /** Effective page size the server read (one of the footer's options). */
  pageSize: number;
  subdomain: string;
  /** Some filter is applied: an empty list then means "nothing matched". */
  hasFilters: boolean;
}

export interface PaymentRow {
  id: string
  method: PosPaymentMethod
  amount: string
}

export interface PosContextBarProps {
  isFullscreen: boolean
  onToggleFullscreen: () => void
  onOpenLastOrders: () => void
}

export interface PosMoreMenuProps {
  isFullscreen: boolean
  onToggleFullscreen: () => void
  onOpenLastOrders: () => void
}

export interface PosLastOrdersDrawerProps {
  storeId: string | null
  subdomain: string
  open: boolean
  onClose: () => void
  /**
   * The POS's open shift (cash registers §6.1): reloads when it changes and
   * picks the empty message ("no sales in this shift"). The server decides
   * the scope on its own.
   */
  cashShiftId?: string | null
}

export interface PosSearchBarProps {
  value: string
  onChange: (value: string) => void
  onScan?: () => void
}

export interface PosCheckoutFooterProps {
  cartItems: CartItem[]
  taxRate: number
  fulfillmentType: 'PICKUP' | 'DELIVERY'
  /** Server cart preview totals (or the local estimate). */
  totals: import('@/features/sales/types/order-totals.types').OrderTotals
  /** The last preview failed — totals are a local estimate. */
  isEstimated: boolean
  minimumOrderAmount?: number | null
  onFulfillmentToggle: () => void
  onCheckout: () => void
  /** The pointer reached «Cobrar» or it got the focus: the person is about to open the checkout. */
  onCheckoutIntent?: () => void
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
  showProductCost?: boolean
}

export interface PosSearchResultsProps {
  query: string
  onChange: (value: string) => void
  onScan?: () => void
  results: PosVariantResult[]
  isPending: boolean
  onAddToCart: (variant: PosVariantResult) => void
  onClearSearch: () => void
  selectedIndex?: number | null
  onSelectIndex?: (index: number) => void
  /** Under the search bar while nothing is typed (the POS passes its best sellers as chips). */
  suggestions?: ReactNode
  /** False when the bar lives outside (the phone's results float over the cart under its own bar). Defaults to true. */
  showSearchBar?: boolean
}

export interface UseSurchargedPaymentRowsInput {
  /** The sale without surcharges (server preview): products after discounts + tax + shipping. */
  orderTotal: number
  /** Branch payment methods — their surcharges apply to the rows (point 14). */
  branchPaymentMethods: BranchPaymentMethodRow[] | null | undefined
  modeRequiresPayment: boolean
}

export interface PaymentItemProps {
  /** Order total (server preview): products after discounts + tax + shipping. */
  orderTotal: number
  /** Branch payment methods — their surcharges apply to the rows (point 14). */
  branchPaymentMethods: BranchPaymentMethodRow[] | null | undefined
  /** One per choice — each custom "Otro" method on its own. */
  activeMethods: PaymentMethodKey[]
  methodLabels: Record<string, string>
  multiplePaymentsEnabled: boolean
  /** Drives the loading row and, on `error`, the description of the payment row. */
  methodsStatus: PosMethodsStatus
  /** Mercado Pago chosen with data saved on the device: the item turns blue and says "no connection". */
  mpOffline?: boolean
}

export interface BranchItemProps {
  branches: PosBranch[]
  /** The till's branch — what an empty pickup branch means. */
  currentBranchId: string
}

export interface AddressItemProps {
  showDeliveryError: boolean
}

export interface PosOfflineQueueBannerProps {
  queue: import('@/features/sales/types/offline-queue.types').OfflineQueueState
  onOpen: () => void
}

/** Cash registers stage 19: the shift operations of the queue panel. */
export interface PosOfflineCashShiftOperationsProps {
  queue: import('@/features/sales/types/offline-queue.types').OfflineQueueState
}

export interface PosOfflineQueueDrawerProps {
  queue: import('@/features/sales/types/offline-queue.types').OfflineQueueState
  storeId: string | null
  open: boolean
  onClose: () => void
}
