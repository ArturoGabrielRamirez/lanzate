import { getMpAccountSummaryService } from '@/features/marketplace/services/get-mp-account-summary.service';
import { MpRecentPaymentsTable } from '@/features/marketplace/components/mp-recent-payments-table';

interface MpRecentPaymentsFetcherProps {
  storeId: string;
}

export async function MpRecentPaymentsFetcher({ storeId }: MpRecentPaymentsFetcherProps) {
  try {
    const result = await getMpAccountSummaryService(storeId);
    return <MpRecentPaymentsTable payments={result.payments} />;
  } catch (error) {
    if (error instanceof Error && error.message === 'NO_CONNECTION') {
      return null;
    }
    throw error;
  }
}
