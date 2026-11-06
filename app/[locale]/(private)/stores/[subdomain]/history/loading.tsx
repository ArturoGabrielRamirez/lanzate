import { ActivityLogFilters } from '@/features/activity-log/components/activity-log-filters';
import { ActivityLogSkeleton } from '@/features/activity-log/components/activity-log-skeleton';
import { ContainerInner } from '@/features/global/components/container';

/** Same frame as the history page: its filters and the list, which shows its own loading state. */
export default function HistoryLoading() {
  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <ActivityLogFilters />
      <ActivityLogSkeleton />
    </ContainerInner>
  );
}
