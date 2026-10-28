import { ClockIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { ActivityLogCardRow } from '@/features/activity-log/components/activity-log-card-row';
import { ActivityLogColumnHeader } from '@/features/activity-log/components/activity-log-column-header';
import { Badge } from '@/features/global/components/badge/badge';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { Title } from '@/features/global/components/typography/title/title';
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
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <ClockIcon className="size-4 text-muted-foreground" />
        <Title size="sm">{t('sectionTitle')}</Title>
        <Badge size="sm" variant="outline">{t('count', { count: result.total })}</Badge>
      </div>

      {result.entries.length === 0 ? (
        <EmptyState size="compact" icon={<ClockIcon className="h-4 w-4" />} title={t('empty')} />
      ) : (
        <>
          <ActivityLogColumnHeader />
          <div className="flex flex-col gap-2">
            {result.entries.map((entry) => (
              <ActivityLogCardRow key={entry.id} entry={entry} subdomain={subdomain} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
