'use client';

import { CloudOff } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { sendServiceWorkerMessage } from '@/features/offline/utils/send-service-worker-message';
import { Link } from '@/i18n/navigation';

/**
 * "No connection" screen. The service worker serves it when a private page is not saved and the network fails.
 * It cannot call any server action: it asks the service worker (`GET_STATUS`) which pages are saved and only
 * offers the sales link when that page is saved. The link to the dashboard is always there.
 */
export function OfflinePageContent() {
  const t = useTranslations('offline.page');
  const locale = useLocale();
  const [savedPaths, setSavedPaths] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let cancelled = false;

    void sendServiceWorkerMessage({ type: 'GET_STATUS' }).then((status) => {
      if (!cancelled && status) {
        setSavedPaths(new Set(status.docs.map((doc) => doc.url)));
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const canGoSell = savedPaths.has(`/${locale}/new-sale`);

  return (
    <EmptyState
      icon={<CloudOff className="h-4 w-4" />}
      title={t('title')}
      description={t('description')}
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {/* The URL of this screen is the page that failed: reloading retries that page. */}
          <Button onClick={() => window.location.reload()}>{t('retry')}</Button>
          {canGoSell && (
            <Button variant="secondary" asChild>
              <Link href="/new-sale" prefetch={false}>
                {t('goSell')}
              </Link>
            </Button>
          )}
          {/* Always offered, not conditional on `GET_STATUS`: if the dashboard is not saved the worker serves this screen again. */}
          <Button variant="secondary" asChild>
            <Link href="/dashboard" prefetch={false}>
              {t('goHome')}
            </Link>
          </Button>
        </div>
      }
    />
  );
}
