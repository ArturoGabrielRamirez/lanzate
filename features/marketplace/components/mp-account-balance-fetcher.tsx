import { MpAccountBalanceCard } from '@/features/marketplace/components/mp-account-balance-card';
import { getMpBalanceService } from '@/features/marketplace/services/get-mp-balance.service';
import type { MpAccountBalanceFetcherProps } from '@/features/marketplace/types/components';

export async function MpAccountBalanceFetcher({ storeId }: MpAccountBalanceFetcherProps) {
  try {
    const balance = await getMpBalanceService(storeId);
    return <MpAccountBalanceCard balance={balance} lastUpdated={new Date()} />;
  } catch {
    return null;
  }
}
