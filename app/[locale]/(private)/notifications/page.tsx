import { Bell } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { Title } from '@/features/global/components/typography/title/title';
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
    <div className="flex flex-col gap-4 w-full max-w-2xl mx-auto">
      <div className="flex items-center gap-2">
        <Bell className="h-5 w-5 text-primary" />
        <Title className="border-none mb-0 pb-0">{t('title')}</Title>
      </div>

      <Suspense fallback={<NotificationsPageSkeleton />}>
        <NotificationsPageFetcher searchParams={resolvedSearchParams} />
      </Suspense>
    </div>
  );
}
