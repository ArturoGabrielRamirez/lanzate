import { MpRecentPaymentsTable } from '@/features/marketplace/components/mp-recent-payments-table';
import { getMpRecentPaymentsService } from '@/features/marketplace/services/get-mp-recent-payments.service';
import type { MpRecentPaymentsFetcherProps } from '@/features/marketplace/types/components';

export async function MpRecentPaymentsFetcher({ storeId }: MpRecentPaymentsFetcherProps) {
  try {
    const payments = await getMpRecentPaymentsService(storeId);
    return <MpRecentPaymentsTable payments={payments} />;
  } catch {
    return <MpRecentPaymentsTable payments={[]} />;
  }
}
