import { type Prisma } from '@prisma/client'
import { type z } from 'zod'

import type { CashActorContext } from '@/features/cash-registers/types/cash-registers.types'
import { type fulfillmentUpdateSchema } from '@/features/sales/schemas/fulfillment-validation.schema'
import {
  type addOrderPaymentSchema,
  type assignRefundItemsSchema,
  type cancelOrderSchema,
  type changeOrderPaymentMethodSchema,
  type dispatchOrderSchema,
  type mpRefundSchema,
  type refundOrderSchema,
  type returnToStoreSchema,
  type undoOrderHandoverSchema,
  type voidOrderPaymentReasonSchema,
} from '@/features/sales/schemas/order-management.schema'

import type { DeliveryStatus, DigitalStatus, FulfillmentStatus, FulfillmentType, PickupStatus, RefundCashSource } from '@prisma/client'
import type * as yup from 'yup'

// ─── Shared primitives ────────────────────────────────────────────────────────

export type CheckoutMode = 'PAID' | 'UNPAID'
export type PosPaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'

// ─── Cancel order ─────────────────────────────────────────────────────────────

/** Restocks go back to the branch the sale deducted from (its SALE_DEDUCT movements). */
export interface RestockOrderInventoryItem {
  orderItemId: string
  variantId: string | null
  quantity: number
}

/** Choosing where returned units go when the sale's branch is archived (M12). */
export interface RefundReturnBranchOptions {
  required: boolean
  suggestedBranchId: string | null
  branches: Array<{ id: string; name: string }>
}

export interface RestockOrderInventoryInput {
  orderId: string
  items: RestockOrderInventoryItem[]
  createdByUserId: string | null
  /** When set, movements are recorded as RETURN_RESTOCK and linked to this refund instead of CANCEL_RESTOCK. */
  orderRefundId?: string
  /**
   * Where units deducted at a branch that is now archived go back to (M12) —
   * required then, chosen in the refund dialog. Ignored for live branches.
   */
  returnBranchId?: string | null
}

export interface UpdateOrderCancelledInput {
  orderId: string
  cancelledByUserId: string | null
  reasonCode?: string
  reasonText?: string
  stockReturnMode: 'NONE' | 'RESTOCK_ALL' | 'RESTOCK_ITEMS'
}

export interface CancelOrderInput {
  orderId: string
  /** null = cancelled by the system (reservation expired, block 3). */
  cancelledByUserId: string | null
  reasonCode?: string
  reasonText?: string
  stockReturnMode: 'NONE' | 'RESTOCK_ALL' | 'RESTOCK_ITEMS'
  /** Item IDs to restock selectively. Only used when stockReturnMode === 'RESTOCK_ITEMS'. */
  itemIds?: string[]
  /**
   * Reservation-expiry job only (D7): cancel only if, under the order lock, the
   * order is still unpaid, nothing was handed over and a reservation expired
   * before this moment — a handover at the same instant wins.
   */
  onlyIfReservationExpiredBefore?: Date
  /**
   * What to do with money charged in person, if any is left to decide on (the
   * "seña al cancelar" bajo) — recomputed and required under the lock when it
   * applies, regardless of what the caller passes here. `cashSource`: where the
   * refunded deposit comes from (cash registers §4.10) — required when the
   * store's mode is not DISABLED, ignored otherwise.
   */
  depositDecision?: { choice: 'REFUND'; cashSource?: RefundCashSource | null } | { choice: 'KEEP'; reason: string }
  /** What the canceller may do with cash registers (§4.10). Absent (the system, tests) = refund as before. */
  cashActor?: CashActorContext
}

// ─── Refund order ─────────────────────────────────────────────────────────────

export interface CreateOrderRefundDataInput {
  orderId: string
  orderPaymentId?: string
  amount: Prisma.Decimal
  currency: string
  reason?: string
  /** MercadoPago's refund id, when the refund is one at MP (A1-MP). */
  mpRefundId?: string | null
  metadata?: Prisma.InputJsonValue
  /** Local refunds with cash registers on: where the money came from (cash registers §4.10). */
  cashSource?: RefundCashSource | null
  /** The refunder's shift, when the money leaves the drawer (cash registers §4.10). */
  cashShiftId?: string | null
}

/** One order line the customer gives back, and how many of its units. */
export interface OrderRefundItemSelection {
  orderItemId: string
  quantity: number
}

/** An order line as resolveRefundItems needs it. */
export interface RefundableOrderLine {
  id: string
  name: string
  quantity: number
  lineTotal: number
  variantId: string | null
}

/** A picked line after validation, priced at what was charged. */
export interface ResolvedRefundItem {
  orderItemId: string
  variantId: string | null
  quantity: number
  amount: number
}

export interface CreateOrderRefundInput {
  orderId: string
  amount: Prisma.Decimal
  reason?: string
  actorUserId: string
  // No orderPaymentId (M20): a refund recorded by hand never says which payment
  // it gives back, and one taken from the caller could point at a payment of
  // another order or store. MercadoPago refunds go through processMpRefundService,
  // which finds the payment itself.
  /** Lines and units the customer gives back. Empty or missing: a money-only refund. */
  items?: OrderRefundItemSelection[]
  /** Send the returned units back to stock (never more than the sale deducted). Defaults to false. */
  returnToStock?: boolean
  /** Branch the returned units go back to when the sale's branch is archived (M12). */
  returnBranchId?: string | null
  /** Where the money comes from (cash registers §4.10): required when the store's mode is not DISABLED, ignored otherwise. */
  cashSource?: RefundCashSource | null
  /** What the refunder may do with cash registers. Absent = refund as before, not linked to any shift. */
  cashActor?: CashActorContext
}

export interface CreateOrderRefundActionInput {
  orderId: string
  amount: number
  reason?: string
  /** Where the money comes from (cash registers §4.10): required when the store's mode is not DISABLED. */
  cashSource?: RefundCashSource
  /** Lines and units the customer gives back. Empty or missing: a money-only refund. */
  items?: OrderRefundItemSelection[]
  /** Send the returned units back to stock. Defaults to false. */
  returnToStock?: boolean
  /** Branch the returned units go back to when the sale's branch is archived (M12). */
  returnBranchId?: string | null
}

/**
 * Lines that came back for a refund made in the MercadoPago panel (A1-MP,
 * phase 3). The money is already recorded by the webhook; this only says
 * which units came back. No items: nothing came back, the refund stops asking.
 */
export interface AssignOrderRefundItemsInput {
  orderId: string
  orderRefundId: string
  actorUserId: string
  items: OrderRefundItemSelection[]
  returnToStock?: boolean
  returnBranchId?: string | null
}

export type AssignOrderRefundItemsActionInput = Omit<AssignOrderRefundItemsInput, 'actorUserId'>

// ─── Fulfillment update ───────────────────────────────────────────────────────

/**
 * The step the store asks for (M29): one sub-status field, the one of the
 * fulfillment's type. The status it leaves is worked out on the server.
 */
export interface FulfillmentTransitionRequest {
  deliveryStatus?: DeliveryStatus
  pickupStatus?: PickupStatus
  digitalStatus?: DigitalStatus
}

export type FulfillmentSubStatusField = keyof FulfillmentTransitionRequest

export interface FulfillmentTransitionState {
  type: FulfillmentType
  status: FulfillmentStatus
  deliveryStatus: DeliveryStatus | null
  pickupStatus: PickupStatus | null
  digitalStatus: DigitalStatus | null
}

export interface FulfillmentTransition {
  field: FulfillmentSubStatusField
  /** As stored — null for a fulfillment created without a sub-status. */
  from: DeliveryStatus | PickupStatus | DigitalStatus | null
  to: DeliveryStatus | PickupStatus | DigitalStatus
  status: FulfillmentStatus
}

export interface UpdateOrderFulfillmentActionInput extends FulfillmentTransitionRequest {
  fulfillmentId: string
  /** The person handing the order over saw its unconfirmed expired units (M10). */
  confirmExpiredHandover?: boolean
  /** The person handing the order over knows it isn't fully charged (D7). */
  confirmUnpaidHandover?: boolean
  /** Only when dispatching a delivery (IN_TRANSIT). */
  carrier?: string
  trackingNumber?: string
  /** Optional note on this move (e.g. why a delivery on its way "volvió al local", M29 resto). */
  reason?: string
}

export interface UpdateOrderFulfillmentInput extends UpdateOrderFulfillmentActionInput {
  orderId: string
  actorUserId: string
}

export interface UpdateOrderFulfillmentDataInput {
  fulfillmentId: string
  orderId: string
  /** The status the service read — the update only applies if it's still that. */
  fromStatus: FulfillmentStatus
  transition: FulfillmentTransition
  carrier?: string
  trackingNumber?: string
}


export type FulfillmentUpdateInput = z.infer<typeof fulfillmentUpdateSchema>

/** "Deshacer retiro/entrega" (M29 resto): owner/admin only, reason mandatory. */
export interface UndoOrderHandoverActionInput {
  orderId: string
  fulfillmentId: string
  reason: string
}

export interface UndoOrderHandoverInput extends UndoOrderHandoverActionInput {
  actorUserId: string
}

/**
 * "Revocar acceso" on an AVAILABLE/DELIVERED digital fulfillment (M29 resto,
 * opción b) — doesn't go through resolveFulfillmentTransition, same reason
 * undoOrderHandoverService doesn't: making it available is itself the
 * terminal step (status COMPLETED), so OPEN_STATUSES would reject it there.
 * Same permission as any other fulfillment move (can_update_orders) — no
 * reason captured, doesn't reopen the order.
 */
export interface RevokeDigitalAccessActionInput {
  fulfillmentId: string
}

export interface RevokeDigitalAccessInput extends RevokeDigitalAccessActionInput {
  orderId: string
  actorUserId: string
}

// ─── Payment management ───────────────────────────────────────────────────────

export type ManualPaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'
export type ChangeablePaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER' | 'ACCOUNT' | 'MERCADOPAGO'

export interface VoidOrderPaymentInput {
  orderId: string
  paymentId: string
  /** Mandatory when the payment belongs to an already closed shift (cash registers §4.9). */
  reason?: string
}

/** What the service takes: the action's input plus what the server derived (never from the client). */
export interface VoidOrderPaymentServiceInput extends VoidOrderPaymentInput {
  /** What the actor may do with cash registers (R6). Absent = only the shift's own cashier. */
  cashActor?: CashActorContext
}

export interface ChangeOrderPaymentMethodInput {
  orderId: string
  paymentId: string
  newMethod: ChangeablePaymentMethod
  /** The custom "Otro" method to change to — only with newMethod OTHER (sales-bajo-custom-method-surcharge.md). */
  newCustomKey?: string
  /** Mandatory when the payment belongs to an already closed shift (cash registers §4.9). */
  reason?: string
}

/** What the service takes: the action's input plus what the server derived (never from the client). */
export interface ChangeOrderPaymentMethodServiceInput extends ChangeOrderPaymentMethodInput {
  /** What the actor may do with cash registers (R6). Absent = only the shift's own cashier. */
  cashActor?: CashActorContext
}

export interface ChangeOrderPaymentMethodResult {
  orderId: string
  paymentStatus: string
}

// ─── Form value types (inferred from schemas) ─────────────────────────────────

export type AddOrderPaymentFormValues = yup.InferType<typeof addOrderPaymentSchema>
export type RefundOrderFormValues = yup.InferType<typeof refundOrderSchema>
export type MpRefundFormValues = yup.InferType<typeof mpRefundSchema>
export type AssignRefundItemsFormValues = yup.InferType<typeof assignRefundItemsSchema>
export type DispatchOrderFormValues = yup.InferType<typeof dispatchOrderSchema>
export type ChangeOrderPaymentMethodFormValues = yup.InferType<typeof changeOrderPaymentMethodSchema>
export type CancelOrderFormValues = yup.InferType<typeof cancelOrderSchema>
export type ReturnToStoreFormValues = yup.InferType<typeof returnToStoreSchema>
export type UndoOrderHandoverFormValues = yup.InferType<typeof undoOrderHandoverSchema>
export type VoidOrderPaymentReasonFormValues = yup.InferType<typeof voidOrderPaymentReasonSchema>

/** What sending the download email did (sales-digital-delivery-plan.md, fases 3 y 6). */
export type DigitalDownloadEmailOutcome = 'SENT' | 'NO_EMAIL' | 'NOTHING_TO_SEND' | 'FAILED'

export interface ResendDigitalLinkActionInput {
  /** The email to send to; replaces the order's email when it changed. */
  email: string
}
