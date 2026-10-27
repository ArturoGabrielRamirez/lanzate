import { type Prisma } from '@prisma/client'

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

export type PosCheckoutMode = 'PAID' | 'UNPAID' | 'RESERVED' | 'PREORDER' | 'QUOTE'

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
   * Product variant ID
   * Maps to OrderItem.variantId (nullable in DB for simple products)
   */
  variantId: string | null;

  /**
   * Product ID (required for DB relation)
   * Maps to OrderItem.productId
   */
  productId: string;

  /**
   * Quantity of items
   * Must be positive integer
   */
  quantity: number;

  /**
   * Price per unit at time of sale (sent from client for reference, overridden by DB price for variants)
   * NOTE: Server fetches the actual price from DB for any item with variantId.
   * For items with variantId=null (custom/service items), customUnitPrice is used instead.
   */
  price: number;

  /**
   * Custom unit price — only used when variantId is null (precio libre)
   * Set by the cashier for custom/service items with no product variant in the system.
   * Trusted server-side since there is no DB price to look up.
   */
  customUnitPrice?: number;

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

  /** Campaign the cashier saw applied to this line — lets the server report PROMO_ENDED. */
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
   * 'QUOTE'    — estimate only, lifecycleStatus=QUOTE, no stock, no payment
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
    amount: number;
    mpPaymentId?: string;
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
   * Quote expiration datetime (ISO string) — only relevant when checkoutMode='QUOTE'
   * Maps to Order.quoteExpiresAt
   */
  quoteExpiresAt?: string;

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
}

// ─── Data layer input types ───────────────────────────────────────────────────



export interface CreateOrderDataInput {
  tx: PrismaTransactionClient
  userId: string
  orderInput: PosOrderInput
  saleNumber: number
  /** Σ list price × qty (before discounts). */
  subtotal: Prisma.Decimal
  discountTotal: Prisma.Decimal
  taxTotal: Prisma.Decimal
  shippingTotal: Prisma.Decimal
  /** subtotal − discountTotal + taxTotal + shippingTotal */
  total: Prisma.Decimal
  /** Moment the sale happened — the offline moment for replays, now otherwise. */
  placedAt: Date
}

export interface AddOrderPaymentDataInput {
  tx: PrismaTransactionClient
  orderId: string
  branchId: string
  payments: Array<{
    method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER' | 'ACCOUNT' | 'MERCADOPAGO'
    amount: number
    mpPaymentId?: string
    /** Stored as OrderPayment.metadata (e.g. cash change: { tendered, change }). */
    metadata?: Record<string, unknown>
  }>
  createdByUserId: string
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
  /** POS checkout only: selling expired units needs the cashier's confirmation (point 11). */
  askBeforeExpired?: boolean
  /** Variants whose expired units the cashier agreed to sell (POS popup, point 11). */
  confirmExpiredVariantIds?: string[]
  /**
   * When true, suppresses the internal PAYMENT_UPDATED OrderEvent creation.
   * Use when the caller (e.g. changeOrderPaymentMethod) will create its own event.
   */
  skipEvent?: boolean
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
}

export interface AddOrderPaymentInput {
  orderId: string
  payments: Array<{ method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'; amount: number }>
  /** Optional transaction reference (e.g. MP payment ID) stored in OrderPayment.metadata */
  reference?: string
}

export interface AddOrderPaymentResult {
  orderId: string
  paymentStatus: string
}

export interface AddOrderPaymentActionInput {
  orderId: string
  payments: Array<{ method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'; amount: number }>
  /** Optional transaction reference (e.g. MP payment ID) stored in OrderPayment.metadata */
  reference?: string
}

export interface ReserveOrderInventoryDataInput {
  tx: import('@/features/global/types').PrismaTransactionClient
  orderId: string
  /** orderItemId per variantId — built after createOrderItemsData */
  orderItems: Array<{ id: string; variantId: string | null }>
  items: PosOrderItemInput[]
  branchId: string
}

/** One cart line already priced by the server (list price + campaign price). */
export interface PricedPosOrderLine {
  item: PosOrderItemInput
  listPrice: number
  effectivePrice: number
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
}

export interface CreateOrderFulfillmentsDataInput {
  tx: import('@/features/global/types').PrismaTransactionClient
  orderId: string
  orderInput: PosOrderInput
}


export type PosOrderItemSchemaType = yup.InferType<typeof posOrderItemSchema>
export type PosOrderSchemaType = yup.InferType<typeof posOrderSchema>

// ─── Void order payment ───────────────────────────────────────────────────────

export interface VoidOrderPaymentDataInput {
  tx: PrismaTransactionClient
  orderId: string
  paymentId: string
  actorUserId: string
}

export interface VoidOrderPaymentDataResult {
  previousPaymentStatus: string
  newPaymentStatus: string
  amount: number
  method: string
}

/** Store configuration used by the POS server to price and validate a sale. */
export interface PosOrderContext {
  /** Store tax rate as a percentage (0–100). */
  taxRate: number
  settings: import('@/features/stores/types/checkout-settings.types').CheckoutSettingsRow
  /** Payment methods of the sale's branch (or the main branch). */
  branchMethods: Array<{ method: string; isEnabled: boolean }>
}
