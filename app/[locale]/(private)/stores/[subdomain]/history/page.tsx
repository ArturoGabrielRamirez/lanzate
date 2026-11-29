import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { ActivityLogExportButton } from '@/features/activity-log/components/activity-log-export-button';
import { ActivityLogFetcher } from '@/features/activity-log/components/activity-log-fetcher';
import { ActivityLogFilters } from '@/features/activity-log/components/activity-log-filters';
import { ActivityLogSkeleton } from '@/features/activity-log/components/activity-log-skeleton';
import type { HistoryPageProps } from '@/features/activity-log/types';
import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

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
 * Displays a filterable, paginated audit trail of all store activity on ListPageLayout
 * (toolbar with the filters and the CSV export, list, footer); this route has no banner.
 * Employees must have can_view_reports permission to access this page.
 */
export default async function HistoryPage({ params, searchParams }: HistoryPageProps) {
  const { subdomain, locale } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) notFound();
  if (accessContext.store.deletedAt) notFound();

  if (!accessContext.isOwner && !accessContext.permissions.can_view_reports) {
    return (
      <ContainerInner className="grow flex flex-col">
        <StoreAccessDenied
          storeName={accessContext.store.name}
          backHref={`/${locale}/stores/${subdomain}`}
        />
      </ContainerInner>
    );
  }

  const storeId = accessContext.store.id;

  return (
    <ListPageLayout toolbar={<ActivityLogFilters trailing={<ActivityLogExportButton storeId={storeId} />} />}>
      {/* The footer (paginator) lives in ActivityLogContainer: it needs the fetched total */}
      <Suspense fallback={<ActivityLogSkeleton toolbar={false} />}>
        <ActivityLogFetcher storeId={storeId} subdomain={subdomain} searchParams={resolvedSearchParams} />
      </Suspense>
    </ListPageLayout>
  );
}
