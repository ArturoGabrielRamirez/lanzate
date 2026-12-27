import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { ExpiryListBodySkeleton } from '@/features/product-expiry/components/expiry-list-body-skeleton';

/**
 * Loading state of the expiry page: the same toolbar slots (search, the Filters button, and at the
 * right end the "Reportes" button and the Con seguimiento / Sin seguimiento toggle; no primary
 * action), the tracked list and its footer.
 */
export function ExpiryListSkeleton() {
  return (
    <ListPageLayout toolbar={<ListToolbarSkeleton primaryAction={false} trailingActions={2} />}>
      <ExpiryListBodySkeleton />
    </ListPageLayout>
  );
}
