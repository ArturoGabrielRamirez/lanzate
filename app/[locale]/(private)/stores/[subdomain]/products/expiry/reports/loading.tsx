import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { ExpiryReportsSkeleton } from '@/features/product-expiry/components/expiry-reports-skeleton';

/** Same frame as the reports page while it loads: the toolbar slots (search, Filters, the status toggle) and the list with its footer. */
export default function ExpiryReportsLoading() {
  return (
    <ListPageLayout toolbar={<ListToolbarSkeleton primaryAction={false} trailingActions={1} />}>
      <ExpiryReportsSkeleton />
    </ListPageLayout>
  );
}
