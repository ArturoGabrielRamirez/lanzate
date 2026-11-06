import { AnalyticsSkeleton } from '@/features/analytics/components/analytics-skeleton';
import { ContainerInner } from '@/features/global/components/container';

/** Loading state of the analytics page: the same frame as the loaded one. */
export default function AnalyticsLoading() {
  return (
    <ContainerInner className="grow flex flex-col gap-3">
      <AnalyticsSkeleton />
    </ContainerInner>
  );
}
