/**
 * Order Event Payload Types
 *
 * Type-safe payload definitions for OrderEvent audit trail.
 * Each event type has specific from/to/metadata structures.
 *
 * The OrderEvent model stores JSON in from/to/metadata fields.
 * These types provide compile-time safety when creating events.
 */

import type { StockWarning } from '@/features/sales/types/order-stock.types';
import type { MpPaymentIssue } from '@/features/sales/types/webhook.types';

import type {
  FulfillmentStatus,
  OrderLifecycleStatus,
  OrderPaymentStatus,
} from '@prisma/client';


/**
 * CREATED Event - Order Creation Metadata
 */
export interface OrderCreatedMetadata {
  channel: 'POS' | 'STOREFRONT';
  itemCount: number;
  total: number;
  branchId: string;
  /** Campaign applied to each order line (orderItemId → snapshot at sale time). Shown on receipts. */
  lineCampaigns?: import('@/features/sales/types/receipt.types').LineCampaigns;
  /** Present when the sale was charged offline and replayed by the queue. */
  offline?: {
    queuedAt: string | null;
    evaluatedAt: string;
    warnings: import('@/features/sales/types/pos-order-rules.types').OfflineSaleWarning[];
  };
}

/**
 * STATUS_CHANGED Event - Lifecycle Status Change
 */
export interface OrderStatusChangedFrom {
  lifecycleStatus: OrderLifecycleStatus;
}

export interface OrderStatusChangedTo {
  lifecycleStatus: OrderLifecycleStatus;
  reason?: string;
}

/**
 * PAYMENT_UPDATED Event - Payment Status Change
 */
export interface OrderPaymentUpdatedFrom {
  paymentStatus: OrderPaymentStatus;
  paidTotal: number;
}

export interface OrderPaymentUpdatedTo {
  paymentStatus: OrderPaymentStatus;
  paidTotal: number;
}

/**
 * Union Type for Type-Safe Event Creation
 *
 * Use this type to ensure event payloads match the expected structure.
 * Discriminated by eventType field.
 */
export type OrderEventPayload =
  | {
      eventType: 'CREATED';
      metadata: OrderCreatedMetadata;
    }
  | {
      eventType: 'STATUS_CHANGED';
      from: OrderStatusChangedFrom;
      to: OrderStatusChangedTo;
    }
  | {
      eventType: 'PAYMENT_UPDATED';
      from: OrderPaymentUpdatedFrom;
      to: OrderPaymentUpdatedTo;
    };

export interface OrderCancelledMetadata {
  reasonCode?: string;
  reasonText?: string;
  stockReturnMode: 'NONE' | 'RESTOCK_ALL' | 'RESTOCK_ITEMS';
}

export interface OrderRefundedMetadata {
  amount: number;
  totalRefunded?: number;
  paymentStatus: string;
  orderPaymentId?: string;
  /** Older refunds: whether everything went back to stock. */
  stockReturnMode?: 'NONE' | 'RESTOCK_ALL' | 'RESTOCK_ITEMS';
  /** Lines and units given back (refunds since audit A1). */
  items?: { orderItemId: string; quantity: number }[];
  returnToStock?: boolean;
}

export interface FulfillmentUpdatedState {
  fulfillmentStatus: FulfillmentStatus;
  subStatus: string | null;
}

export interface OrderCancelledFrom {
  lifecycleStatus: OrderLifecycleStatus;
  paymentStatus: OrderPaymentStatus;
}

export interface OrderCancelledTo {
  lifecycleStatus: 'CANCELLED';
}

export type ExtendedOrderEventPayload =
  | OrderEventPayload
  | {
      eventType: 'CANCELLED';
      from: OrderCancelledFrom;
      to: OrderCancelledTo;
      metadata: OrderCancelledMetadata;
    }
  | {
      eventType: 'REFUNDED';
      metadata: OrderRefundedMetadata;
    }
  | {
      eventType: 'FULFILLMENT_UPDATED';
      from: FulfillmentUpdatedState;
      to: FulfillmentUpdatedState;
      /**
       * autoReleased: a digital fulfillment made available by the order getting paid, not by a person (fase 3).
       * autoRevoked: its access pulled because the order was cancelled or the money given back (fase 5).
       * Both from sales-digital-delivery-plan.md.
       */
      metadata?: { autoReleased?: boolean; autoRevoked?: 'CANCELLED' | 'REFUNDED' };
    }
  | {
      eventType: 'PAYMENT_METHOD_CHANGED';
      /** label: the custom "Otro" method's name, when it was one (sales-bajo-custom-method-surcharge.md). */
      from: { method: string; label?: string | null; paymentStatus: OrderPaymentStatus; paidTotal: number };
      to: { method: string; label?: string | null; paymentStatus: OrderPaymentStatus; paidTotal: number };
    }
  | {
      eventType: 'NOTE_ADDED';
      message: string;
      /**
       * Stock notes of a sale (point 11): expired units sold, lots short.
       * Surcharge recalculated with the method actually used (point 14).
       */
      metadata?:
        | { stockWarnings: StockWarning[] }
        | { surchargeChange: { from: number; to: number } }
        /** A MercadoPago payment the owner has to look at (block 1). */
        | { paymentIssues: MpPaymentIssue[] }
        /** Reservation deadline moved by "Extender reserva" (block 3). */
        | { reservationExtended: { until: string; wasExpired: boolean } }
        /** The buyer's email changed with "Reenviar link" (sales-digital-delivery-plan.md, fase 6). */
        | { customerEmailChanged: { from: string | null; to: string } }
        /** A cancelled order went back to open with "Reactivar pedido" (M23). */
        | { orderReopened: { paid: boolean; reservedUntil: string | null } }
        // Expired units seen by whoever handed the order over (bloque 5, M10)
        | { expiredUnitsAcknowledged: true; units: Array<{ productName: string; quantity: number }> }
        // Handed over before it was fully charged (D7), with what the stock couldn't cover then
        | { unpaidHandover: true; amountDue: number; step: string; stockWarnings?: StockWarning[] }
        // Products that came back for a refund made in the MercadoPago panel (A1-MP, phase 3)
        | { orderRefundId: string; items: Array<{ orderItemId: string; quantity: number }>; returnToStock: boolean }
        // An optional note on a fulfillment move, e.g. "volvió al local" (M29 resto)
        | { fulfillmentMoveReason: { fulfillmentId: string; toSubStatus: string } }
        // A PICKED_UP/DELIVERED handover undone within 48h, owner/admin only (M29 resto)
        | { handoverUndone: { fulfillmentId: string; fromSubStatus: string; toSubStatus: string } };
    };
