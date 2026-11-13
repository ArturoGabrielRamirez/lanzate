import type { MPPaymentData, MPPaymentRefund } from '@/features/billing/types/billing'

import type { Prisma } from '@prisma/client'

export type WebhookResponse = { ok: boolean; duplicate?: boolean }

/**
 * Something about a MercadoPago payment the owner has to look at (block 1):
 * - DUPLICATE_PAYMENT: a second approved payment for an order already paid
 *   (both are recorded — refund one with "Reembolsar");
 * - AMOUNT_MISMATCH: the payment's amount differs from what was due (the real
 *   amount is recorded);
 * - CURRENCY_MISMATCH: another currency (not recorded);
 * - PAID_AFTER_CANCEL: paid after the order was cancelled (recorded, no stock
 *   leaves — refund it or reopen the order, block 3);
 * - OVERPAID: the payment went over what the order still owed — an old link
 *   paid after part or all of it was paid in the store (recorded — refund the
 *   difference, A5).
 * Saved as NOTE_ADDED metadata.paymentIssues and sent as ORDER_PAYMENT_ISSUE.
 */
export type MpPaymentIssue = {
  code: 'DUPLICATE_PAYMENT' | 'AMOUNT_MISMATCH' | 'CURRENCY_MISMATCH' | 'PAID_AFTER_CANCEL' | 'OVERPAID'
  mpPaymentId: string
  expected?: number
  received?: number
  currency?: string
}

/** What applying a MercadoPago payment did — see applyMpPaymentToOrderService. */
export type ApplyMpPaymentOutcome =
  | { kind: 'applied' | 'unchanged'; orderId: string; orderPaymentId: string }
  /** A POS QR payment: the POS verifies it when the sale is created. */
  | { kind: 'pos' }
  /** Collected by another account, or the order belongs to another store. */
  | { kind: 'foreign' }
  /** No order of this store matches it. */
  | { kind: 'not_found' }

export interface StoreOwnerEmailInfo {
  storeName: string
  ownerEmail: string
}

export interface OrderChargebackDetails {
  storeId: string
  orderId: string
  saleNumber: number
  amount: number
  currency: string
}

export type CreateOrderPaymentWebhookEventInput = {
  providerEventId: string | null
  topic: string | null
  type: string | null
  payload: unknown
  payloadHash: string
}

export type UpdateOrderPaymentStatusInput = {
  mpPaymentId?: string | null
  mpStatus: string
  mpStatusDetail?: string
  status: 'CAPTURED' | 'AUTHORIZED' | 'PENDING' | 'CANCELLED' | 'FAILED'
  paidAt?: Date
}

export interface ApplyMpPaymentInput {
  storeId: string
  /** The store's connected MercadoPago account — the only valid collector. */
  mpSellerUserId: string
  /** The payment as MercadoPago reports it now (never the notification body). */
  mpPayment: MPPaymentData
  /** The webhook event to mark, when called from a notification. */
  eventId?: string
}

export interface VerifyMpWebhookSignatureInput {
  xSignature: string | null
  xRequestId: string | null
  dataId: string | null
  secret: string
}

/** A payment's refunds as MercadoPago reports them — see recordMpRefundsData. */
export interface RecordMpRefundsInput {
  orderId: string
  orderPaymentId: string
  paymentAmount: Prisma.Decimal
  currency: string
  mpStatus: string
  /** MP's `transaction_amount_refunded`, in cents. */
  refundedCents: number
  mpRefunds: MPPaymentRefund[]
}

export interface RecordMpRefundsResult {
  /** A refund Lanzate asked for and was still PENDING got closed. */
  closedPending: boolean
  /** Cents recorded as new refund rows. */
  recordedCents: number
  /** Closed shifts that got an MP_REVERSAL adjustment from this call (announce LATE_ADJUSTMENT after the commit). */
  reversalShiftIds: string[]
}
