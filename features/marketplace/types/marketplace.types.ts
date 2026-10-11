import type { AccountType, MpConnectionStatus } from '@prisma/client';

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

export interface MpPosQrData {
  qrDataUrl: string;
  preferenceId: string;
}

export interface PosMpPaymentStatus {
  status: 'paid' | 'pending'
  paidAmount: number
}

/** Raw shape returned by MercadoPago's `POST /oauth/token` (create + refresh). */
export interface MpOAuthTokenResponse {
  access_token: string;
  refresh_token?: string;
  user_id: number;
  expires_in?: number;
  public_key?: string;
}
