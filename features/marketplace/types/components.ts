import type { MpAccountBalance, MpPaymentSummary, StoreMpConnectionSummary } from '@/features/marketplace/types/marketplace.types';

import type { AccountType } from '@prisma/client';

export interface MercadoPagoConnectSectionProps {
  storeId: string;
  subdomain: string;
  locale: string;
  isOwner: boolean;
}

export interface MercadoPagoConnectCardProps {
  storeId: string;
  initialStatus: StoreMpConnectionSummary;
  accountType: AccountType;
  subdomain: string;
  locale: string;
}

export interface MpAccountBalanceCardProps {
  balance: MpAccountBalance;
  lastUpdated: Date;
}

export interface MpAccountBalanceFetcherProps {
  storeId: string;
}

export interface MpRecentPaymentsTableProps {
  payments: MpPaymentSummary[];
}

export interface MpRecentPaymentsFetcherProps {
  storeId: string;
}

export interface MpTransferCandidatesListProps {
  storeId: string;
  onSelect: (candidate: import('@/features/marketplace/types/marketplace.types').PosMpTransferCandidate) => void;
}

export type PaymentStatusBadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline';

export interface MpDynamicQrBlockProps {
  storeId: string;
  amount: number;
  onClearCart?: () => void;
  onQrPaid?: (mpPaymentId?: string, mpPreferenceId?: string) => void;
  /** Shown instead of the generic error when the QR failed for lack of connection (informative tone). */
  offlineNotice?: string;
}

export type QrState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; qrDataUrl: string; preferenceId: string; externalReference: string }
  | { status: 'error' }
  | { status: 'paid'; amount: number }
  | { status: 'expired' }
