/**
 * Order Stock Types (point 11)
 *
 * One deduction path for stock + lots (deductOrderStockData), the stock the POS
 * shows and checks against, and the notes a sale leaves when lots were short
 * or expired units were sold.
 */

import type { PrismaTransactionClient } from '@/features/global/types'
import type { CartItem } from '@/features/sales/types/pos.types'

/** What the POS can sell of a variant at a branch right now. */
export interface PosStockAvailability {
  /** false → unlimited ("Stock ilimitado" or product without stock control). */
  tracked: boolean
  stock: number
  /** Units held by other orders' active reservations (online buyers, señas). */
  reserved: number
  /** Sellable without asking. */
  available: number
  /** Extra units from expired lots, sellable at the POS only with confirmation. */
  expired: number
}

export interface GetPosStockAvailabilityInput {
  storeId: string
  branchId: string
  variantIds: string[]
}

/** Recorded on the order (NOTE_ADDED event metadata.stockWarnings). */
export type StockWarning =
  | { code: 'EXPIRED_UNITS_SOLD'; productName: string; quantity: number; confirmed: boolean }
  | { code: 'BATCHES_SHORT'; productName: string; quantity: number }
  | { code: 'STOCK_SHORT'; productName: string; quantity: number }
  /** Offline replay (M6): units other orders had apartadas that this sale took. */
  | { code: 'RESERVATIONS_UNCOVERED'; productName: string; quantity: number; saleNumbers: string[] }
  /** Cancel/refund (sales-bajo-archived-variant-stock.md): units of an archived variant that didn't go back to stock. */
  | { code: 'ARCHIVED_VARIANT_NOT_RESTOCKED'; productName: string; quantity: number }

/** A variant's stock row at one branch. */
export interface VariantBranchKey {
  variantId: string
  branchId: string
}

export interface DeductOrderStockInput {
  tx: PrismaTransactionClient
  orderId: string
  createdByUserId: string | null
  /**
   * Only the POS checkout can ask the cashier: when true, selling expired units
   * needs `confirmExpiredVariantIds` (else EXPIRED_CONFIRMATION_REQUIRED). Every
   * other path — offline replay, a later payment, the webhook — happens after the
   * goods already left, so expired units are taken and noted on the order.
   */
  askBeforeExpired?: boolean
  /** Variants whose expired units the cashier agreed to sell (POS popup). */
  confirmExpiredVariantIds?: string[]
  /**
   * Payment already captured elsewhere (MercadoPago webhook): never throw for
   * missing stock — deduct what there is and note the rest on the order.
   */
  tolerateShortStock?: boolean
  /**
   * Only consume this order's active reservations; items without one are left
   * alone (MercadoPago webhook: a cancelled order already released them, so a
   * late capture must not deduct stock again).
   */
  reservedOnly?: boolean
  /**
   * Offline replay of a sale already charged at the counter (M6): the goods
   * left, so missing stock never rejects the sale. Takes what the branch has —
   * free good units, then expired ones, then units other orders had apartadas
   * (RESERVATIONS_UNCOVERED), never units of held lots — and returns the rest
   * as STOCK_SHORT. Those two are returned for the sale's offline warnings
   * and not written to the stock note, so the detail shows them once.
   */
  offlineReplay?: boolean
}

/** A cart line that would sell units from expired lots (POS confirmation popup). */
export interface ExpiredCartLine {
  variantId: string
  name: string
  /** Units that would come from expired lots. */
  count: number
}

/** Per-store reservation deadlines (StoreCheckoutSettings, block 3). */
export interface ReservationDeadlineSettings {
  reservationMinutesMercadoPago: number
  reservationHoursOther: number
}

/** An order's reservation deadline (block 3). */
export interface OrderReservationDeadline {
  /** null = nothing expires (POS seña, or no tracked products). */
  expiresAt: Date | null
  expired: boolean
}

/** What one run of the reservation expiry job did (block 3). */
export interface ExpireReservationsResult {
  checked: number
  cancelled: number
  /** Mercado Pago orders found paid while reconciling, instead of cancelled. */
  paid: number
  failed: number
}

export interface UsePickupBranchStockInput {
  storeId: string
  /** The till's branch. */
  branchId: string
  /** Pickup branch picked in the checkout ('' = the till's own branch). */
  pickupBranchId: string
  cartItems: CartItem[]
}

/** A cart line the pickup branch can't fully cover. */
export interface PickupShortLine {
  variantId: string
  name: string
  /** Units the pickup branch can sell (good + expired). */
  available: number
}

export interface PickupBranchStock {
  /** Cart items with the pickup branch's availability (or the cart as it is). */
  items: CartItem[]
  shortLines: PickupShortLine[]
  /** The pickup branch's stock is still loading. */
  isPending: boolean
}
