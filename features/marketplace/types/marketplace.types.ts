import type { OrderRefundItemSelection } from '@/features/sales/types/order-management.types';

import type { AccountType, MpConnectionStatus, Prisma } from '@prisma/client';

export interface StoreMpConnectionSummary {
  status: MpConnectionStatus;
  mpSellerUserId: string | null;
  verificationStatus: string | null;
  connectedAt: Date | null;
  tokenExpiresAt: Date | null;
}

export interface McDecryptedConnection {
  storeId: string;
  mpSellerUserId: string;
  accessToken: string;
  refreshToken: string | null;
  tokenExpiresAt: Date | null;
}

export interface StoreNeedingReauth {
  id: string
  name: string
  subdomain: string
}

export interface MpNeedsReauthDetails {
  storeId: string;
  storeName: string;
  storeSubdomain: string;
  ownerEmail: string;
}

export interface MpConnectSectionData {
  status: StoreMpConnectionSummary;
  accountType: AccountType;
}

export interface CreateMpPaymentLinkInput {
  storeId: string;
  storeOwnerId: string;
  /** What the buyer pays — always computed on the server. */
  amount: number;
  currency?: string;
  title: string;
  itemId: string;
  /** Lets the webhook and the reconciliation find what this payment is for. */
  externalReference: string;
  expiresAt: Date;
  /** Where Mercado Pago sends the buyer back (storefront only). */
  backUrls?: { success: string; pending: string; failure: string };
}

export interface MpPaymentLink {
  preferenceId: string;
  /** The Checkout Pro link — never sandbox_init_point (Mercado Pago removed the sandbox). */
  initPoint: string;
  expiresAt: Date;
}

export interface MpPosQrData {
  qrDataUrl: string;
  preferenceId: string;
  externalReference: string;
}

export interface PosMpPaymentStatus {
  status: 'paid' | 'pending'
  paidAmount: number
  mpPaymentId?: string
}

export interface MpAccountBalance {
  available_balance: number;
  unavailable_balance: number;
  total_amount: number;
  currency_id: string;
}

export interface MpPaymentSummary {
  id: string;
  date_created: string;
  date_approved: string | null;
  status: string;
  status_detail: string;
  transaction_amount: number;
  currency_id: string;
  payment_type_id: string;
  payer: { email: string } | null;
}

export interface MpAccountSummary {
  balance: MpAccountBalance;
  payments: MpPaymentSummary[];
}

export interface MpPaymentPayer {
  email: string | null
}

export interface CreateMpApiRefundInput {
  orderId: string
  orderPaymentId: string
  amount: Prisma.Decimal
  currency: string
  mpRefundId: string
  reason?: string
}

export interface ProcessMpRefundOptions {
  reason?: string
  /** Lines and units the customer gives back (the money refund is always the full payment). */
  items?: OrderRefundItemSelection[]
  /** Send the returned units back to stock. */
  returnToStock?: boolean
  actorUserId?: string
  /** Branch the returned units go back to when the sale's branch is archived (M12). */
  returnBranchId?: string | null
}

export interface ProcessMpRefundActionInput {
  orderId: string
  reason?: string
  items?: OrderRefundItemSelection[]
  returnToStock?: boolean
  /** Branch the returned units go back to when the sale's branch is archived (M12). */
  returnBranchId?: string | null
}

/** Raw shape returned by MercadoPago's `POST /oauth/token` (create + refresh). */
export interface MpOAuthTokenResponse {
  access_token: string;
  refresh_token?: string;
  user_id: number;
  expires_in?: number;
  public_key?: string;
}

// ─── POS payment verification (audit point A/B) ────────────────────────────

export interface VerifiedMpPaymentData {
  mpStatus: string
  mpStatusDetail: string | null
  mpExternalReference: string | null
}

export interface VerifyPosMpPaymentsInput {
  storeId: string
  payments: import('@/features/sales/types/pos-order-rules.types').PosPaymentInput[]
  /** Offline replays never reject: an unverifiable payment becomes a warning instead. */
  offline: boolean
}

export interface VerifyPosMpPaymentsResult {
  /** mpPaymentId → MP data to persist on the OrderPayment. */
  verifiedById: Map<string, VerifiedMpPaymentData>
  warnings: import('@/features/sales/types/pos-order-rules.types').OfflineSaleWarning[]
}

// ─── "Transferencias recibidas" (decision Q1) ──────────────────────────────

export interface PosMpTransferCandidate {
  mpPaymentId: string;
  dateApproved: string;
  amount: number;
  payerEmail: string | null;
  /** MP's own classification — e.g. account_money (MP wallet) vs bank_transfer. */
  operationType: string | null;
}

