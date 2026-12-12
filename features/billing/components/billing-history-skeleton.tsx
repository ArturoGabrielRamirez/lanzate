import { BillingHistoryColumnHeader } from '@/features/billing/components/billing-history-column-header';
import {
  BILLING_HISTORY_ROW_GRID_CLASSNAME,
  BILLING_HISTORY_SKELETON_ROWS,
} from '@/features/billing/constants';
import { BILLING_DEFAULT_PAGE_SIZE } from '@/features/billing/constants/invoice.constants';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { FIELD_RADIUS_CLASSNAME } from '@/features/global/constants/form-field.constants';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Loading twin of the billing history page: the status filter group and the payments table with
 * its pagination. These are what the free and the paid screens have in common; the plan notice is
 * only drawn once loaded, for a paid plan, so it is not guessed here.
 */
export function BillingHistorySkeleton() {
  return (
    <div aria-hidden="true" className="flex grow flex-col">
      <ListPageLayout
        toolbar={<ListToolbar filters={<Skeleton className={cn('h-9 w-80 max-w-full', FIELD_RADIUS_CLASSNAME)} />} />}
      >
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
      </ListPageLayout>
    </div>
  );
}
