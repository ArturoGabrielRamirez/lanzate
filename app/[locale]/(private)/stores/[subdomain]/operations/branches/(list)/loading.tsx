import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { BranchListSkeleton } from '@/features/stores/components/branch-list-skeleton';

/** Same frame as the branches page; its filters need the plan limits, so they show as a toolbar skeleton. */
export default function BranchesLoading() {
  return (
    <ListPageLayout toolbar={<ListToolbarSkeleton />}>
      <BranchListSkeleton />
    </ListPageLayout>
  );
}
