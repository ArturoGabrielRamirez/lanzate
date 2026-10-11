import type { StoreMpConnectionSummary } from '@/features/marketplace/types/marketplace.types';

import type { AccountType } from '@prisma/client';

export interface MercadoPagoConnectSectionProps {
  storeId: string;
}

export interface MercadoPagoConnectCardProps {
  storeId: string;
  initialStatus: StoreMpConnectionSummary;
  accountType: AccountType;
}

export interface MpDynamicQrBlockProps {
  storeId: string;
  amount: number;
}

export type QrState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; qrDataUrl: string }
  | { status: 'error' }
