/**
 * Email Service Types
 *
 * Type definitions for the Resend-based email service and
 * all branded email templates.
 */

import type { ReactElement, ReactNode } from 'react';

/**
 * Input type for the sendEmail service function.
 */
export interface SendEmailInput {
  to: string | string[];
  subject: string;
  react: ReactElement;
  replyTo?: string;
}

/**
 * Props for the WelcomeEmail template.
 */
export interface WelcomeEmailProps {
  email: string;
}

/**
 * Props for the PasswordResetEmail template.
 */
export interface PasswordResetEmailProps {
  email: string;
}

/**
 * Props for the StoreCreatedEmail template.
 */
export interface StoreCreatedEmailProps {
  email: string;
  storeName: string;
}

/**
 * Props for the StoreClosedEmail template.
 */
export interface StoreClosedEmailProps {
  email: string;
  storeName: string;
}

/**
 * Props for the BranchCreatedEmail template.
 */
export interface BranchCreatedEmailProps {
  email: string;
  storeName: string;
  branchName: string;
  /** Set only when the actor isn't the owner — an employee with can_manage_branches created this. */
  createdByEmail?: string;
}

/**
 * Props for the BranchDeletedEmail template.
 */
export interface BranchDeletedEmailProps {
  email: string;
  storeName: string;
  branchName: string;
  /** Set only when the actor isn't the owner — an employee with can_manage_branches archived this. */
  deletedByEmail?: string;
  /** Only present when the branch had stock to resolve. */
  stockResolutionType?: 'transfer' | 'discard';
}

/**
 * Props for the FirstProductEmail template.
 */
export interface FirstProductEmailProps {
  email: string;
  productName: string;
}

/**
 * Props for the ContactNotificationEmail template.
 * Sent to the support team when a visitor submits the contact form.
 */
export interface ContactNotificationEmailProps {
  name: string;
  email: string;
  category: string;
  message: string;
}

/**
 * Props for the ReplyEmail template.
 * Sent to the user when a support agent replies to their inquiry.
 */
export interface ReplyEmailProps {
  recipientName?: string;
  category?: string;
  originalMessage: string;
  replyMessage: string;
  agentName?: string;
}

/**
 * Props for the OtpEmail template.
 * Sent when the user must verify a critical operation via a one-time code.
 */
export interface OtpEmailProps {
  email: string;
  code: string;
}

export interface DeletionRequestedEmailProps {
  email: string;
  scheduledDate: string;
  gracePeriodDays: number;
}

export interface DeletionCancelledEmailProps {
  email: string;
}

export interface DeletionExecutedEmailProps {
  email: string;
}

export interface OrdersClaimedEmailProps {
  email: string;
  orderCount: number;
}

export interface StoreInvitationAcceptedEmailProps {
  storeName: string;
  accepterName: string;
  role: 'MANAGER' | 'EMPLOYEE';
  storeUrl: string;
}

export interface StoreInvitationEmailProps {
  storeName: string;
  inviterName: string;
  role: 'MANAGER' | 'EMPLOYEE';
  inviteUrl: string;
}

export interface SubscriptionActivatedEmailProps {
  email: string;
  planName: string;
  nextBillingDate?: string;
}

export interface NewSubscriptionAlertEmailProps {
  userEmail: string;
  planName: string;
  nextBillingDate?: string;
}

export interface ChargebackNotificationEmailProps {
  email: string;
  storeName: string;
  orderNumber: string;
  amount: number;
  currency: string;
  orderId: string;
}

export interface BillingChargebackAlertEmailProps {
  chargebackId: string;
}

export interface MpNeedsReauthEmailProps {
  email: string;
  storeName: string;
  settingsUrl: string;
}

export interface StoreEmployeeRemovedEmailProps {
  employeeName: string;
  storeName: string;
  removerName: string;
}

export interface StoreEmployeeLeftEmailProps {
  leaverName: string;
  storeName: string;
  storeUrl: string;
}

export interface OrderExpiredEmailProps {
  customerName: string | null;
  storeName: string;
  orderNumber: string;
  /** The order's tracking page on the store. */
  orderUrl: string;
}

/** How the order stands on payment, as the confirmation mail tells it. */
export type OrderConfirmationPayment =
  | { kind: 'PAID' }
  /** Pay on Mercado Pago from the order page. `deadline` is when the reservation ends (formatted), if it does. */
  | { kind: 'MERCADOPAGO'; amount: string; deadline: string | null }
  /** Transfer to the store's account: label/value rows with the account data. */
  | { kind: 'TRANSFER'; amount: string; deadline: string | null; rows: { label: string; value: string }[] }
  /** Cash, card at the counter or any other method settled in person. */
  | { kind: 'ON_DELIVERY'; amount: string };

export interface OrderConfirmationEmailProps {
  customerName: string | null;
  storeName: string;
  /** Sale number, padded (0012). */
  orderNumber: string;
  items: { label: string; amount: string }[];
  totals: { label: string; value: string; highlight?: boolean }[];
  payment: OrderConfirmationPayment;
  /** Pickup or delivery sentence; null for an all-digital order. */
  fulfillmentNote: string | null;
  /** Sentence about digital products when the order has some; null otherwise. */
  digitalNote: string | null;
  contactPhone: string | null;
  orderUrl: string;
  /** The store's withdrawal page with this order already filled in. */
  withdrawalUrl: string;
}

export interface WithdrawalRequestReceivedEmailProps {
  customerName: string | null;
  storeName: string;
  /** The code that proves the request (ARR-XXXXXXXX). */
  code: string;
  /** The store's page for the buyer to come back to. */
  storeUrl: string;
}

export interface WithdrawalRequestStoreEmailProps {
  storeName: string;
  code: string;
  customerName: string;
  customerEmail: string;
  /** Sale number of the buyer's order, when one was found. */
  orderNumber: number | null;
  isLate: boolean;
  /** The store's panel, on the withdrawal requests. */
  panelUrl: string;
}

export interface DigitalDownloadEmailProps {
  customerName: string | null;
  storeName: string;
  orderNumber: string;
  /** One per digital line: the product as sold and its download page on the store. */
  downloads: { productName: string; url: string }[];
}

/** Props of the shared email frame (document, header, footer). */
export interface EmailLayoutProps {
  /** Preview text shown next to the subject in the inbox. */
  preview: string;
  subtitle: string;
  /** Wordmark under the logo. Defaults to "Lanzate". */
  heading?: string;
  /** The footer date is left out for static templates (e.g. Supabase) where it would be the build date. */
  showDate?: boolean;
  children: ReactNode;
}

export interface EmailHeaderProps {
  subtitle: string;
  heading?: string;
}

export interface EmailFooterProps {
  showDate?: boolean;
}

export interface EmailButtonProps {
  href: string;
  children: ReactNode;
  variant?: 'primary' | 'danger';
}

export interface EmailCodeProps {
  code: string;
}

export interface EmailAlertProps {
  tone?: 'primary' | 'danger' | 'success' | 'warning' | 'info';
  children: ReactNode;
}

export interface EmailInfoBlockProps {
  rows: { label: string; value: ReactNode; highlight?: boolean }[];
}

/** One titled block of label/value rows of the cash shift closing receipt mail. */
export interface CashShiftClosedEmailSection {
  title: string;
  rows: { label: string; value: string; highlight?: boolean }[];
}

export interface CashShiftClosedEmailProps {
  recipientName: string;
  storeName: string;
  registerName: string;
  branchName: string;
  /** Already formatted lines about the shift (who, when, how it closed). */
  sections: CashShiftClosedEmailSection[];
  /** The close's difference is past the store's tolerance: the mail says so first. */
  differenceNotice: string | null;
  /** The shift's detail inside the app. */
  detailUrl: string;
}
