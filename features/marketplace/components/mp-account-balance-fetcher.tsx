import { MpAccountBalanceCard } from '@/features/marketplace/components/mp-account-balance-card';
import { getMpAccountSummaryService } from '@/features/marketplace/services/get-mp-account-summary.service';
import type { MpAccountBalanceFetcherProps } from '@/features/marketplace/types/components';

export async function MpAccountBalanceFetcher({ storeId }: MpAccountBalanceFetcherProps) {
  try {
    const result = await getMpAccountSummaryService(storeId);
    return <MpAccountBalanceCard balance={result.balance} lastUpdated={new Date()} />;
  } catch (error) {
    if (error instanceof Error && error.message === 'NO_CONNECTION') {
      return null;
    }
    throw error;
  }
}
