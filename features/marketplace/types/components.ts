import type { StoreMpConnectionSummary } from '@/features/marketplace/types/marketplace.types';

export interface MercadoPagoConnectSectionProps {
  storeId: string;
}

export interface MercadoPagoConnectCardProps {
  storeId: string;
  initialStatus: StoreMpConnectionSummary;
}
