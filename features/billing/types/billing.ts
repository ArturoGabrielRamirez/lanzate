/**
 * Billing Feature Types
 *
 * Type definitions for the billing feature data layer.
 * Re-exports Prisma types and defines input/filter types.
 */

import type {
  Payment,
  Invoice,
  PlanChangeLog,
  Subscription,
  PaymentStatus,
  AccountType,
  InitiatorType,
  SubscriptionStatus as PrismaSubscriptionStatus,
} from '@prisma/client';

// Re-export Prisma types
export type { Payment, Invoice, PlanChangeLog, Subscription, PaymentStatus, AccountType, InitiatorType };

// Re-export SubscriptionStatus enum from Prisma with alias to avoid name collision
export type { PrismaSubscriptionStatus };

/**
 * Subscription with its last payment included
 */
export type SubscriptionWithLastPayment = Subscription & {
  payments: Payment[];
};

/**
 * Input type for creating a new payment record
 */
export interface CreatePaymentInput {
  subscriptionId: string;
  mercadopagoPaymentId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paidAt?: Date;
  // AFIP-ready fields (optional)
  cuit?: string;
  ivaAmount?: number;
  netAmount?: number;
  caeCode?: string;
}

/**
 * Input type for creating a new invoice record
 */
export interface CreateInvoiceInput {
  paymentId: string;
  customerName: string;
  customerEmail: string;
  subtotal: number;
  ivaAmount: number;
  total: number;
  // AFIP-ready fields (optional)
  customerCuit?: string;
  caeCode?: string;
  caeExpirationDate?: Date;
}

/**
 * Input type for creating a plan change log record
 */
export interface CreatePlanChangeLogInput {
  subscriptionId: string;
  previousPlan: AccountType;
  newPlan: AccountType;
  initiatorType: InitiatorType;
  initiatorId: string | null;
}

/**
 * Filters for querying payments
 */
export interface PaymentFilters {
  page?: number;
  pageSize?: number;
  status?: PaymentStatus;
  dateFrom?: Date;
  dateTo?: Date;
}

/**
 * Paginated payments response
 */
export interface PaginatedPayments {
  data: Payment[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * MercadoPago subscription data for updating subscription.
 *
 * The optional `accountType` and `pendingAccountType` fields support
 * plan promotion when a webhook AUTHORIZED event arrives:
 * - set `accountType` to the newly confirmed plan
 * - set `pendingAccountType: null` to clear the pending upgrade
 */
export interface MercadopagoSubscriptionData {
  mercadopagoPreapprovalId: string;
  status: 'PENDING' | 'AUTHORIZED' | 'PAUSED' | 'CANCELLED';
  nextBillingDate?: Date;
  /** Promote subscription to this plan (written only when provided). */
  accountType?: AccountType;
  /** Clear or set the pending upgrade target (written only when provided; explicit null clears the field). */
  pendingAccountType?: AccountType | null;
}

/**
 * MercadoPago Payment data structure (subset of fields we use)
 */
/** One refund of a MercadoPago payment, as listed on the payment. */
export interface MPPaymentRefund {
  id?: number | string;
  amount?: number;
  /** 'approved' once the money went back. */
  status?: string;
}

export interface MPPaymentData {
  id: string | number;
  status: string;
  status_detail?: string;
  transaction_amount: number;
  /** Total refunded so far, from the MP panel or the API (partial refunds keep status 'approved'). */
  transaction_amount_refunded?: number;
  /** Each refund at MP, so they can be recorded one by one (A1-MP). */
  refunds?: MPPaymentRefund[];
  currency_id: string;
  date_approved?: string;
  external_reference?: string;
  /** MercadoPago account that collected the payment — must be the store's connected account. */
  collector_id?: string | number;
  payer?: {
    email?: string;
  };
  metadata?: {
    preapproval_id?: string;
  };
}

/**
 * MercadoPago Preapproval data structure (subset of fields we use)
 */
export interface MPPreapprovalData {
  id: string;
  status: string;
  external_reference?: string;
  next_payment_date?: string;
}

/**
 * Options for handlePaymentCreated to allow dependency injection for testing
 */
export interface HandlePaymentCreatedOptions {
  getPayment?: (id: string) => Promise<MPPaymentData>;
  subscriptionId?: string;
  paymentData?: MPPaymentData;
}

/**
 * Options for handlePaymentUpdated to allow dependency injection for testing
 */
export interface HandlePaymentUpdatedOptions {
  getPayment?: (id: string) => Promise<MPPaymentData>;
  paymentData?: MPPaymentData;
}

/**
 * Options for handleSubscriptionPreapprovalUpdated to allow dependency injection for testing
 */
export interface HandleSubscriptionPreapprovalUpdatedOptions {
  getPreapproval?: (id: string) => Promise<MPPreapprovalData>;
  preapprovalData?: MPPreapprovalData;
}

/**
 * Last payment information for subscription status
 */
export interface LastPaymentInfo {
  amount: number;
  status: PaymentStatus;
  paidAt: Date | null;
}

/**
 * Subscription status response for getSubscriptionStatusAction
 */
export interface SubscriptionStatus {
  planType: AccountType;
  status: PrismaSubscriptionStatus;
  nextBillingDate: Date | null;
  mercadopagoId: string | null;
  lastPayment: LastPaymentInfo | null;
}

/**
 * Payment with its associated invoice
 */
export type PaymentWithInvoice = Payment & {
  invoice: Invoice | null;
};

/**
 * Invoice PDF generation response
 */
export interface InvoicePdfResult {
  buffer: Buffer;
  filename: string;
}

/**
 * MercadoPago webhook notification body
 *
 * External API shape received from MercadoPago webhook POST requests.
 */
export interface WebhookNotification {
  type: string;
  action?: string;
  data: { id: string };
}

export interface SubscriptionActivatedDetails {
  userId: string
  planName: string
  nextBillingDate?: string
}

export interface CancelAnonymizedSubscriptionsResult {
  cancelledCount: number;
  cancelledSubscriptionIds: string[];
  failedSubscriptionIds: string[];
}
