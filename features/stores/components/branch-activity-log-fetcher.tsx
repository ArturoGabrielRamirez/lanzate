import { ClockIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { ActivityLogCardRow } from '@/features/activity-log/components/activity-log-card-row';
import { ActivityLogColumnHeader } from '@/features/activity-log/components/activity-log-column-header';
import { DetailListSection } from '@/features/global/components/detail-list-section';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { getBranchActivityLogsData } from '@/features/stores/data';
import type { BranchActivityLogFetcherProps } from '@/features/stores/types/branch-detail.types';

export async function BranchActivityLogFetcher({
  branchId,
  storeId,
  subdomain,
}: BranchActivityLogFetcherProps) {
  const t = await getTranslations('store.branches.detail.history');
  const result = await getBranchActivityLogsData({ branchId, storeId, pageSize: 5 });

  return (
    <DetailListSection
      icon={<ClockIcon />}
      title={t('sectionTitle')}
      count={t('count', { count: result.total })}
      header={<ActivityLogColumnHeader />}
      isEmpty={result.entries.length === 0}
      emptyState={<EmptyState size="compact" rounded="control" icon={<ClockIcon className="h-4 w-4" />} title={t('empty')} />}
    >
      {result.entries.map((entry) => (
        <ActivityLogCardRow key={entry.id} entry={entry} subdomain={subdomain} />
      ))}
    </DetailListSection>
  );
}
