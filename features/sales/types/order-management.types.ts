import { type Prisma } from '@prisma/client'
import { type z } from 'zod'

import { type fulfillmentUpdateSchema } from '@/features/sales/schemas/fulfillment-validation.schema'
import {
  type addOrderPaymentSchema,
  type cancelOrderSchema,
  type changeOrderPaymentMethodSchema,
  type dispatchOrderSchema,
  type mpRefundSchema,
  type refundOrderSchema,
} from '@/features/sales/schemas/order-management.schema'

import type { DeliveryStatus, DigitalStatus, PickupStatus } from '@prisma/client'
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
}

// ─── Refund order ─────────────────────────────────────────────────────────────

export interface CreateOrderRefundDataInput {
  orderId: string
  orderPaymentId?: string
  amount: Prisma.Decimal
  currency: string
  reason?: string
  metadata?: Prisma.InputJsonValue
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
}

export interface CreateOrderRefundActionInput {
  orderId: string
  amount: number
  reason?: string
  /** Lines and units the customer gives back. Empty or missing: a money-only refund. */
  items?: OrderRefundItemSelection[]
  /** Send the returned units back to stock. Defaults to false. */
  returnToStock?: boolean
  /** Branch the returned units go back to when the sale's branch is archived (M12). */
  returnBranchId?: string | null
}

// ─── Fulfillment update ───────────────────────────────────────────────────────

export interface UpdateOrderFulfillmentInput {
  fulfillmentId: string
  /** The person handing the order over saw its unconfirmed expired units (M10). */
  confirmExpiredHandover?: boolean
  orderId: string
  status?: import('@prisma/client').FulfillmentStatus
  deliveryStatus?: DeliveryStatus
  pickupStatus?: PickupStatus
  digitalStatus?: DigitalStatus
  carrier?: string
  trackingNumber?: string
  actorUserId: string
}

export interface UpdateOrderFulfillmentActionInput {
  fulfillmentId: string
  /** The person handing the order over saw its unconfirmed expired units (M10). */
  confirmExpiredHandover?: boolean
  status?: import('@prisma/client').FulfillmentStatus
  deliveryStatus?: DeliveryStatus
  pickupStatus?: PickupStatus
  digitalStatus?: DigitalStatus
  carrier?: string
  trackingNumber?: string
}


export type FulfillmentUpdateInput = z.infer<typeof fulfillmentUpdateSchema>

// ─── Payment management ───────────────────────────────────────────────────────

export type ManualPaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'
export type ChangeablePaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER' | 'ACCOUNT' | 'MERCADOPAGO'

export interface VoidOrderPaymentInput {
  orderId: string
  paymentId: string
}

export interface ChangeOrderPaymentMethodInput {
  orderId: string
  paymentId: string
  newMethod: ChangeablePaymentMethod
}

export interface ChangeOrderPaymentMethodResult {
  orderId: string
  paymentStatus: string
}

// ─── Form value types (inferred from schemas) ─────────────────────────────────

export type AddOrderPaymentFormValues = yup.InferType<typeof addOrderPaymentSchema>
export type RefundOrderFormValues = yup.InferType<typeof refundOrderSchema>
export type MpRefundFormValues = yup.InferType<typeof mpRefundSchema>
export type DispatchOrderFormValues = yup.InferType<typeof dispatchOrderSchema>
export type ChangeOrderPaymentMethodFormValues = yup.InferType<typeof changeOrderPaymentMethodSchema>
export type CancelOrderFormValues = yup.InferType<typeof cancelOrderSchema>
