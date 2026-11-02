import { BillingHistoryColumnHeader } from '@/features/billing/components/billing-history-column-header';
import {
  BILLING_FILTERS_SKELETON_BUTTONS,
  BILLING_HISTORY_ROW_GRID_CLASSNAME,
  BILLING_HISTORY_SKELETON_ROWS,
} from '@/features/billing/constants';
import { BILLING_DEFAULT_PAGE_SIZE } from '@/features/billing/constants/invoice.constants';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/**
 * Loading twin of the billing history page: the breadcrumb and title, the status filters and the
 * payments table with its pagination. These are what the free and the paid screens have in common;
 * the membership card is only drawn once loaded, for a paid plan, so it is not guessed here.
 */
export function BillingHistorySkeleton() {
  return (
    <div aria-hidden="true" className="flex grow min-h-0 flex-col gap-6">
      <div className="mb-8">
        <Skeleton className="mb-4 h-4 w-40" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="mt-2 h-5 w-96 max-w-full" />
      </div>

      <div className="flex items-center gap-2">
        {Array.from({ length: BILLING_FILTERS_SKELETON_BUTTONS }).map((_, index) => (
          <Skeleton key={index} className="h-9 w-24 rounded-md" />
        ))}
      </div>

      <ListSkeleton
        header={<BillingHistoryColumnHeader />}
        rows={BILLING_HISTORY_SKELETON_ROWS}
        gridClassName={BILLING_HISTORY_ROW_GRID_CLASSNAME}
        columns={3}
        showAmount
        pagination={
          <ListPagination
            currentPage={1}
            pageSize={BILLING_DEFAULT_PAGE_SIZE}
            totalItems={0}
            isLoading={true}
          />
        }
      />
    </div>
  );
}
