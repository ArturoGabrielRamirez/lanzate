import { ClockIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { ActivityLogCardRow } from '@/features/activity-log/components/activity-log-card-row';
import { ActivityLogColumnHeader } from '@/features/activity-log/components/activity-log-column-header';
import { Badge } from '@/features/global/components/badge/badge';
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
        <div className="flex items-center gap-3 rounded-md border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">
          <ClockIcon className="size-4" />
          {t('empty')}
        </div>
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
