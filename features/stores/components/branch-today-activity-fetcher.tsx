import { BranchTodayActivityTimeline } from '@/features/stores/components/branch-today-activity-timeline';
import { getBranchTodayOrdersData } from '@/features/stores/data';
import type { BranchTodayActivityFetcherProps } from '@/features/stores/types/branch-detail.types';

export async function BranchTodayActivityFetcher({
  branchId,
  storeId,
  subdomain,
  openingHours,
}: BranchTodayActivityFetcherProps) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setHours(23, 59, 59, 999);

  const orders = await getBranchTodayOrdersData({ branchId, storeId, start, end });

  return (
    <BranchTodayActivityTimeline
      branchId={branchId}
      storeId={storeId}
      subdomain={subdomain}
      orders={orders}
      openingHours={openingHours}
    />
  );
}
