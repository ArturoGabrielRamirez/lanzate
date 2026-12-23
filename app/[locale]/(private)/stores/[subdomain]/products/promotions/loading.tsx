import { ContainerInner } from '@/features/global/components/container';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { SaleEventListSkeleton } from '@/features/sale-events/components/sale-event-list-skeleton';

/** Same frame as the promotions page while its access check runs: toolbar and the campaigns table. */
export default function PromotionsLoading() {
  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <ListToolbarSkeleton />
      <SaleEventListSkeleton />
    </ContainerInner>
  );
}
