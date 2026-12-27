import { getTranslations } from 'next-intl/server';

import { OfflinePageContent } from '@/features/offline/components/offline-page-content';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('offline.page');

  return {
    title: t('title'),
    robots: { index: false, follow: false },
  };
}

export default function OfflinePage() {
  return <OfflinePageContent />;
}
