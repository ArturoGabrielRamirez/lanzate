import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import {
  ActivityLogFetcher,
  ActivityLogSkeleton,
} from '@/features/activity-log/components';
import { ActivityLogFilters } from '@/features/activity-log/components/activity-log-filters';
import type { HistoryPageProps } from '@/features/activity-log/types';
import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { requireStoreAccess } from '@/features/stores/services/require-store-access.service';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('store.sidebar');
  const t = await getTranslations('profile.comingSoon');

  return {
    title: tTitle('history'),
    description: t('description'),
  };
}

/**
 * History (Activity Log) Page
 *
 * Displays a filterable, paginated audit trail of all store activity.
 * Employees must have can_view_reports permission to access this page.
 */
export default async function HistoryPage({ params, searchParams }: HistoryPageProps) {
  const { subdomain } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await requireStoreAccess(subdomain, dbUser.id, 'can_view_reports');

  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <ActivityLogFilters />
      <Suspense fallback={<ActivityLogSkeleton />}>
        <ActivityLogFetcher
          storeId={accessContext.store.id}
          subdomain={subdomain}
          searchParams={resolvedSearchParams}
        />
      </Suspense>
    </ContainerInner>
  );
}
