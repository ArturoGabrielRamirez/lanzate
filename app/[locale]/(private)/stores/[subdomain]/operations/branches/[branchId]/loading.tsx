import { ContainerInner } from '@/features/global/components/container';
import { BranchDetailSkeleton } from '@/features/stores/components/branch-detail-skeleton';

/** Loading state of the branch detail: the same frame as the page. */
export default function BranchDetailLoading() {
  return (
    <ContainerInner className="flex grow flex-col">
      <BranchDetailSkeleton />
    </ContainerInner>
  );
}
