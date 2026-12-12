'use client';

import { CloudOff } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { sendServiceWorkerMessage } from '@/features/offline/utils/send-service-worker-message';
import { isAllowedDocumentPath, splitLocalePath } from '@/features/offline/utils/sw-routing';
import { Link } from '@/i18n/navigation';

/**
 * "No connection" screen. The service worker serves it when a private page is not saved and the network fails.
 * It cannot call any server action: it asks the service worker (`GET_STATUS`) which pages are saved and only
 * offers the sales link when that page is saved. The link to the dashboard is always there. When the page that failed
 * is one the app saves (dashboard, store home, sales) but nothing is saved for it yet, it says so and asks to connect once.
 */
export function OfflinePageContent() {
  const t = useTranslations('offline.page');
  const locale = useLocale();
  const [savedPaths, setSavedPaths] = useState<ReadonlySet<string>>(new Set());
  const [hasNoDataYet, setHasNoDataYet] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void sendServiceWorkerMessage({ type: 'GET_STATUS' }).then((status) => {
      if (!cancelled && status) {
        setSavedPaths(new Set(status.docs.map((doc) => doc.url)));

        // The URL of this screen is the page that failed. If it is one of the saved kinds and no copy of it is
        // saved (in any language), the person has never opened it on this device with a connection.
        const requested = window.location.pathname;
        const requestedPath = splitLocalePath(requested).path;
        const hasCopy = status.docs.some((doc) => splitLocalePath(doc.url).path === requestedPath);

        setHasNoDataYet(isAllowedDocumentPath(requested) && !hasCopy);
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
      description={hasNoDataYet ? t('noDataYet') : t('description')}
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
