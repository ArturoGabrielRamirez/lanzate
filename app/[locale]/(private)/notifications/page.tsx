import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { BlueprintFrame } from '@/features/landing/components/industrial/blueprint-frame';
import {
  NotificationsPageFetcher,
  NotificationsPageSkeleton,
} from '@/features/notifications/components';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('global.accountNotifications');
  return { title: t('title') };
}

interface NotificationsPageProps {
  searchParams: Promise<{ page?: string; pageSize?: string; category?: string }>;
}

export default async function NotificationsPage({ searchParams }: NotificationsPageProps) {
  const resolvedSearchParams = await searchParams;
  const t = await getTranslations('global.accountNotifications');

  return (
    <BlueprintFrame tag={t('title')} rev="REV. A" wide fillHeight fixedPadding>
      <div className="flex flex-1 flex-col px-4 py-4">
        <Suspense fallback={<NotificationsPageSkeleton />}>
          <NotificationsPageFetcher searchParams={resolvedSearchParams} />
        </Suspense>
      </div>
    </BlueprintFrame>
  );
}
