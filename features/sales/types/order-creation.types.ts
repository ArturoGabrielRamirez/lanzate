import { type Prisma } from '@prisma/client'

import type { CashActorContext } from '@/features/cash-registers/types/cash-registers.types'
import type { PrismaTransactionClient } from '@/features/global/types'
import {
  type posOrderItemSchema,
  type posOrderSchema,
} from '@/features/sales/schemas/order-creation.schema'

import type * as yup from 'yup'


/**
 * Order Creation Types
 *
 * Type definitions for POS order creation flow.
 * These types bridge the gap between the POS cart UI and the Order/Sale database models.
 *
 * Flow:
 * 1. CartItem[] (UI state) → PosOrderInput (action input)
 * 2. Action validates with schema → Service layer
 * 3. Service creates Order + OrderItems (+ fulfillment/audit records)
 * 4. Returns PosOrderResult (client-compatible)
 */

export type PosCheckoutMode = 'PAID' | 'UNPAID' | 'RESERVED' | 'PREORDER'

export type PosFulfillmentType = 'PICKUP' | 'DELIVERY'

export interface PosDeliveryAddress {
  street: string
  city: string
  state?: string
  zipCode?: string
  country: string
  notes?: string
}

/**
 * POS Order Item Input
 *
 * Represents a single item in a POS order.
 * Maps to OrderItem model but uses client-side number type for price.
 */
export interface PosOrderItemInput {
  /**
   * Product variant ID — every line sells a catalog variant (point 12).
   * Maps to OrderItem.variantId
   */
  variantId: string;

  /**
   * Product ID — the server replaces it with the variant's real product before
   * pricing or saving anything (point 12). Maps to OrderItem.productId
   */
  productId: string;

  /**
   * Quantity of items
   * Must be positive integer
   */
  quantity: number;

  /**
   * Price per unit the screen showed — reference only, the server prices every
   * line from the DB.
   */
  price: number;

  /**
   * Fulfillment group key — for mixed fulfillment (items taken now + items shipped later)
   * Items sharing the same group key are assigned to the same OrderFulfillment.
   * Items without a group key go to the default fulfillment.
   */
  fulfillmentGroup?: string;

  /**
   * Unit price the cashier saw for this line — compared against the server price
   * to detect price changes (PRICES_CHANGED / PROMO_ENDED). Never used to charge.
   */
  expectedUnitPrice?: number;

  /** Campaigns the cashier saw applied to this line — lets the server report PROMO_ENDED. */
  expectedSaleEventIds?: string[];

  /**
   * Single-campaign form, from before combinable campaigns (D1). Still accepted
   * for offline sales queued with an older build; read via getExpectedSaleEventIds.
   */
  expectedSaleEventId?: string | null;
}

/**
 * POS Order Input
 *
 * Complete order data submitted from POS checkout.
 * Validated by posOrderSchema before processing.
 */
export interface PosOrderInput {
  /**
   * Store ID for this order
   * Used to generate an auto-incrementing sale number per store
   */
  storeId: string;

  /**
   * Branch ID where the order is created (determines inventory source)
   */
  branchId: string;

  /**
   * Array of order items — minimum 1 required
   */
  items: PosOrderItemInput[];

  /**
   * Client-generated UUID for offline idempotency
   * Prevents duplicate orders when offline queue replays
   */
  clientReferenceId?: string;

  /** POS device identifier for audit trail */
  posDeviceId?: string;

  // ─── Customer info (guest-friendly, all optional) ──────────────────────────

  /** Store customer ID — links to account for cuenta corriente (FK to future StoreCustomer model) */
  storeCustomerId?: string;

  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;

  // ─── Checkout intent ───────────────────────────────────────────────────────

  /**
   * Checkout mode — determines payment, stock, and fulfillment behavior.
   *
   * 'PAID'     — payment captured now, stock deducted, fulfillment completed (for PICKUP)
   * 'UNPAID'   — order saved open, no payment, no stock touch (payment deferred, no guarantee)
   * 'RESERVED' — stock reserved via InventoryReservation, optional partial payment (seña)
   * 'PREORDER' — no stock check/deduction (product not yet in stock), optional payment captured
   *
   * Default: 'PAID' for backward compatibility
   */
  checkoutMode?: PosCheckoutMode;

  /**
   * Payment breakdown — relevant when checkoutMode is 'PAID', 'RESERVED', or 'PREORDER'
   * If absent and checkoutMode='PAID', defaults to a single CASH payment for the full total
   * ACCOUNT — for cuenta corriente (charge to customer account)
   */
  payments?: Array<{
    method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER' | 'ACCOUNT' | 'MERCADOPAGO';
    /** Custom "Otro" method (BranchPaymentMethod.customKey) — only with OTHER. */
    customKey?: string;
    /** Name the POS showed for that custom method — kept only if the server can't find it anymore. */
    customLabel?: string;
    amount: number;
    mpPaymentId?: string;
    /** QR that collected this payment (generatePosMpQrAction) — for traceability, not re-verified. */
    mpPreferenceId?: string;
  }>;

  // ─── Fulfillment ────────────────────────────────────────────────────────────

  /**
   * Fulfillment type — defaults to 'PICKUP'
   * 'DELIVERY' requires deliveryAddress
   */
  fulfillmentType?: PosFulfillmentType;

  /**
   * Delivery address — required when fulfillmentType='DELIVERY'
   */
  deliveryAddress?: PosDeliveryAddress;

  /**
   * Scheduled datetime (ISO string) for programmed pickup or delivery
   * When set with PICKUP+PAID, fulfillment starts as PENDING instead of COMPLETED
   */
  scheduledFor?: string;

  /**
   * Branch where the customer will pick up — defaults to branchId
   * Use when the customer pays at branch A but picks up at branch B
   */
  pickupBranchId?: string;

  /**
   * When true, each distinct fulfillmentGroup in items creates a separate OrderFulfillment.
   * Items without a fulfillmentGroup go to the default fulfillment.
   * Use for mixed orders (some items taken now, others shipped/prepared separately).
   */
  useMixedFulfillment?: boolean;

  /**
   * Total the cashier saw — compared against the server total. Never used to charge.
   * Tax, shipping and campaign prices are always computed server-side.
   */
  expectedTotal?: number;

  /**
   * Set by the offline queue when replaying a sale charged without connection:
   * ISO moment the sale happened. Campaigns are evaluated at that moment (72 h cap)
   * and business-rule mismatches are recorded as warnings instead of rejecting.
   */
  offlineQueuedAt?: string;

  /**
   * Variants whose units from expired lots the cashier agreed to sell (POS popup,
   * point 11). Without it the server rejects with EXPIRED_CONFIRMATION_REQUIRED.
   */
  confirmExpiredVariantIds?: string[];

  /**
   * Payment-method surcharges the screen added (point 14). Compared, never
   * charged: an offline replay whose surcharge changed meanwhile gets a warning;
   * a storefront order whose chosen method's surcharge changed is rejected
   * with SURCHARGE_CHANGED (M22).
   */
  expectedSurchargeTotal?: number;

  /**
   * The shift the screen thinks is open for this cashier (cash registers §4.9):
   * `null` = it thinks there is none, absent = it doesn't say. Compared with
   * the server's, never trusted: a mismatch is `CASH_SHIFT_CHANGED`. Offline,
   * it is the shift the device queued the sale under.
   */
  cashShiftId?: string | null;

  /**
   * Cash registers stage 19 (spec §4.16): the shift the device opened without
   * connection, as its `clientReferenceId` (it has no server id yet). Only
   * read on an offline replay, where the server translates it to the shift.
   */
  cashShiftClientReferenceId?: string | null;

  /**
   * Order notes — free-text instructions from the cashier
   * Maps to Order.notes
   */
  notes?: string;
}

/**
 * POS Order Result
 *
 * Response returned after successful order creation.
 * All Decimal fields serialized to number for client consumption.
 */
export interface PosOrderResult {
  orderId: string;
  saleNumber: number;
  total: number;
  itemCount: number;
  createdAt: string;
  lifecycleStatus: string;
  paymentStatus: string;
  /** The clientReferenceId already had an order: it is returned, nothing was created now (M30). */
  replayed: boolean;
}

// ─── Data layer input types ───────────────────────────────────────────────────



export type OrderChannel = 'POS' | 'STOREFRONT'

/** Storefront also sells digital products (no branch delivery rules, no shipping). */
export type OrderFulfillmentType = PosFulfillmentType | 'DIGITAL'

/**
 * Order Creation Input (point 12)
 *
 * What createOrderTransaction needs from either channel: the POS input plus the
 * storefront-only fulfillment fields. The storefront maps its own input into it.
 */
export interface OrderCreationInput extends Omit<PosOrderInput, 'fulfillmentType'> {
  fulfillmentType?: OrderFulfillmentType
  pickupNotes?: string
  deliveryNotes?: string
  /** Storefront: BranchPaymentMethod the buyer chose — its surcharge goes into the total (point 14). */
  storefrontPaymentMethodId?: string
}

export interface CreateOrderTransactionInput {
  channel: OrderChannel
  /** POS: the cashier. Storefront: the buyer, null for guests. */
  actorUserId: string | null
  orderInput: OrderCreationInput
  /**
   * POS only (cash registers §4.9): what the cashier may do with cash registers,
   * from the access context the action already read. Absent = the sale is not
   * linked to any shift.
   */
  cashActor?: CashActorContext
}

/** What a storefront order keeps of the payment method the buyer chose (point 14). */
export interface SelectedPaymentMethodSnapshot {
  branchPaymentMethodId: string
  method: string
  customKey: string | null
  label: string | null
  surchargeType: 'PERCENTAGE' | 'FIXED'
  surchargeValue: number
}

export interface RefreshOrderSurchargeInput {
  orderId: string
  actorUserId: string | null
  /** Payments about to be created in the same transaction. */
  newPayments?: Array<{ amount: number; surchargeAmount?: number }>
}

export interface PlanOrderFulfillmentsInput<TItem> {
  items: TItem[]
  /** What the screen asked for; undefined when the storefront sent no fulfillment. */
  requestedType: OrderFulfillmentType | undefined
  useMixedFulfillment: boolean | undefined
}

/** planOrderFulfillments: the lines with their group, and the fulfillment the order gets. */
export interface OrderFulfillmentPlan<TItem> {
  items: TItem[]
  /** DIGITAL for an all-digital order; otherwise the physical lines' type (undefined if none was sent). */
  fulfillmentType: OrderFulfillmentType | undefined
  useMixedFulfillment: boolean | undefined
  hasPhysical: boolean
  hasDigital: boolean
}

/** Lines with the variant's real productId, plus products that can't be sold any more. */
export interface ResolvedOrderLines<TItem> {
  items: TItem[]
  /** Names of products with a deleted variant or not ACTIVE (draft, archived). */
  unavailableProducts: string[]
}

export interface OrderReplayGuardOptions<T> {
  run: () => Promise<T>
  /** Looks up the order by clientReferenceId — null when the client sent none. */
  findExisting: (() => Promise<T | null>) | null
}

/** Who an order belongs to, per channel (Order.userId / createdByUserId / customerUserId). */
export interface OrderActor {
  channel: OrderChannel
  actorUserId: string | null
}

export interface CreateOrderDataInput {
  tx: PrismaTransactionClient
  actor: OrderActor
  orderInput: OrderCreationInput
  saleNumber: number
  /** Σ list price × qty (before discounts). */
  subtotal: Prisma.Decimal
  discountTotal: Prisma.Decimal
  taxTotal: Prisma.Decimal
  shippingTotal: Prisma.Decimal
  /** Payment-method surcharges (point 14). */
  surchargeTotal: Prisma.Decimal
  /** subtotal − discountTotal + taxTotal + shippingTotal + surchargeTotal */
  total: Prisma.Decimal
  /** Moment the sale happened — the offline moment for replays, now otherwise. */
  placedAt: Date
  /** Storefront: the payment method the buyer chose. */
  selectedPaymentMethod?: SelectedPaymentMethodSnapshot | null
}

export interface AddOrderPaymentDataInput {
  tx: PrismaTransactionClient
  orderId: string
  payments: Array<{
    method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER' | 'ACCOUNT' | 'MERCADOPAGO'
    amount: number
    mpPaymentId?: string
    /** Set only once verifyPosMpPaymentsService confirmed the payment (point B). */
    mpStatus?: string
    mpStatusDetail?: string | null
    mpExternalReference?: string | null
    /** QR that collected this payment — traceability only, not re-verified. */
    mpPreferenceId?: string
    /** Stored as OrderPayment.metadata (e.g. cash change: { tendered, change }). */
    metadata?: Record<string, unknown>
    /** Part of `amount` that is the method's surcharge (point 14). */
    surchargeAmount?: number
    /** Custom "Otro" method used, and its name when charged (sales-bajo-custom-method-surcharge.md). */
    customKey?: string
    methodLabel?: string
  }>
  /** null for orders nobody from the store created (storefront). */
  createdByUserId: string | null
  /**
   * When true, skips inventory deduction even if payment status becomes terminal.
   * Use for PREORDER orders where stock does not yet exist.
   */
  skipInventoryDeduction?: boolean
  /**
   * When true, deducts inventory even if the payment does not reach a terminal status.
   * Use for offline sales charged short at the counter (goods already left).
   */
  forceInventoryDeduction?: boolean
  /** Offline replay (M6): missing stock never rejects the sale (DeductOrderStockInput.offlineReplay). */
  offlineReplay?: boolean
  /** POS checkout only: selling expired units needs the cashier's confirmation (point 11). */
  askBeforeExpired?: boolean
  /** Variants whose expired units the cashier agreed to sell (POS popup, point 11). */
  confirmExpiredVariantIds?: string[]
  /**
   * When true, suppresses the internal PAYMENT_UPDATED OrderEvent creation.
   * Use when the caller (e.g. changeOrderPaymentMethod) will create its own event.
   */
  skipEvent?: boolean
  /** The shift these payments belong to (cash registers §4.9); absent/null = "sin caja". */
  cashShiftId?: string | null
  /** When the money was collected — the sale's moment for an offline replay; now when absent. */
  paidAt?: Date
}

export type FulfillmentState = {
  status: 'AWAITING_STOCK' | 'PENDING' | 'COMPLETED'
  pickupStatus: 'PICKED_UP' | 'IN_PREPARATION' | null
  deliveryStatus: 'AWAITING_COURIER' | null
}

export interface CancelOrderActionInput {
  orderId: string
  reasonCode?: string
  reasonText?: string
  stockReturnMode: 'NONE' | 'RESTOCK_ALL' | 'RESTOCK_ITEMS'
  /** Item IDs to restock selectively. Only used when stockReturnMode === 'RESTOCK_ITEMS'. */
  itemIds?: string[]
  /** Required when the order has money charged in person left to decide on (the "seña al cancelar" bajo). */
  depositDecision?: 'REFUND' | 'KEEP'
  /** Required when depositDecision === 'KEEP'. */
  depositKeptReason?: string
  /** Where the refunded deposit comes from (cash registers §4.10): required when depositDecision === 'REFUND' and the store's mode is not DISABLED. */
  cashSource?: 'CASH_DRAWER' | 'OUTSIDE_DRAWER'
}

export interface AddOrderPaymentInput {
  orderId: string
  /** customKey: the custom "Otro" method, only with OTHER. */
  payments: Array<{ method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'; customKey?: string; amount: number }>
  /** Optional transaction reference (e.g. MP payment ID) stored in OrderPayment.metadata */
  reference?: string
  /** Variants whose expired units the cashier agreed to hand over (M10), when the order wasn't picked up yet. */
  confirmExpiredVariantIds?: string[]
  /** What the collector may do with cash registers (cash registers §4.9). Absent = not linked to any shift. */
  cashActor?: CashActorContext
}

export interface AddOrderPaymentResult {
  orderId: string
  paymentStatus: string
}

export interface AddOrderPaymentActionInput {
  orderId: string
  /** customKey: the custom "Otro" method, only with OTHER. */
  payments: Array<{ method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'; customKey?: string; amount: number }>
  /** Optional transaction reference (e.g. MP payment ID) stored in OrderPayment.metadata */
  reference?: string
  /** Variants whose expired units the cashier agreed to hand over (M10). */
  confirmExpiredVariantIds?: string[]
}

export interface ReserveOrderInventoryDataInput {
  tx: import('@/features/global/types').PrismaTransactionClient
  orderId: string
  /** orderItemId per variantId — built after createOrderItemsData */
  orderItems: Array<{ id: string; variantId: string | null }>
  items: Array<{ variantId: string; quantity: number }>
  branchId: string
  /** Online orders: the reservation's deadline (block 3). null/absent = never expires (POS seña). */
  expiresAt?: Date | null
  /**
   * Units to hold per variant instead of the summed line quantities — an
   * offline seña holds only what the branch had (M6). A variant at 0 gets no reservation.
   */
  quantityByVariant?: Map<string, number>
}

/** One cart line already priced by the server (list price + campaign price). */
export interface PricedPosOrderLine {
  item: PosOrderItemInput
  listPrice: number
  effectivePrice: number
  /** Combinable sale events (D1) already resolved and validated server-side for this line. */
  saleEventIds: string[]
}

export interface CreateOrderItemsDataInput {
  tx: import('@/features/global/types').PrismaTransactionClient
  orderId: string
  /** Products are looked up scoped to this store. */
  storeId: string
  /** Lines priced server-side, in cart order. */
  lines: PricedPosOrderLine[]
  /** Map of fulfillmentGroup → fulfillmentId. Built from createOrderFulfillmentsData. */
  fulfillmentMap: Map<string, string>
  /** Store.taxRate at the moment of the sale — only for taxRateSnapshot, does not change how tax is computed. */
  taxRate: number
}

export interface CreateOrderFulfillmentsDataInput {
  tx: import('@/features/global/types').PrismaTransactionClient
  orderId: string
  channel: OrderChannel
  orderInput: OrderCreationInput
}


export type PosOrderItemSchemaType = yup.InferType<typeof posOrderItemSchema>
export type PosOrderSchemaType = yup.InferType<typeof posOrderSchema>

// ─── Void order payment ───────────────────────────────────────────────────────

export interface VoidOrderPaymentDataInput {
  tx: PrismaTransactionClient
  orderId: string
  paymentId: string
  actorUserId: string
  /** What the actor may do with cash registers (R6, §4.9). Absent = only the shift's own cashier. */
  cashActor?: CashActorContext
  /** Mandatory when the payment belongs to an already closed shift. */
  reason?: string
}

export interface VoidOrderPaymentDataResult {
  previousPaymentStatus: string
  newPaymentStatus: string
  amount: number
  method: string
  /** The payment's shift was closed and got a PAYMENT_VOIDED adjustment: announce it after the commit. */
  lateAdjustmentShiftId: string | null
}

/** Store configuration used by the POS server to price and validate a sale. */
export interface PosOrderContext {
  /** Store tax rate as a percentage (0–100). */
  taxRate: number
  settings: import('@/features/stores/types/checkout-settings.types').CheckoutSettingsRow
  /** Payment methods of the sale's branch (or the main branch). */
  branchMethods: Array<{ method: string; customKey: string | null; label: string | null; isEnabled: boolean }>
  /** Surcharge per payment method of those same methods (point 14). */
  surcharges: import('@/features/sales/types/order-totals.types').SurchargeConfigByMethod
}
