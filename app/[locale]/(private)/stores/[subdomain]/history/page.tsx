import { notFound } from 'next/navigation';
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
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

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
 * Auth and store ownership are verified here before the Suspense boundary
 * so that notFound/redirects resolve fast, independently of the data fetch.
 */
export default async function HistoryPage({ params, searchParams }: HistoryPageProps) {
  const { subdomain } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const store = await getOwnedStoreBySubdomainData(
    subdomain.toLowerCase(),
    dbUser.id,
  );

  if (!store) {
    notFound();
  }

  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <ActivityLogFilters />
      <Suspense fallback={<ActivityLogSkeleton />}>
        <ActivityLogFetcher
          storeId={store.id}
          subdomain={subdomain}
          searchParams={resolvedSearchParams}
        />
      </Suspense>
    </ContainerInner>
  );
}
