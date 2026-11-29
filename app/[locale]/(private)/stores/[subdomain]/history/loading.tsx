import { ActivityLogSkeleton } from '@/features/activity-log/components/activity-log-skeleton';

/** Same frame as the history page while its access check runs: the toolbar slots, the activity table and its footer. */
export default function HistoryLoading() {
  return <ActivityLogSkeleton />;
}
