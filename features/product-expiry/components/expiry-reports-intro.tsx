import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import type { ExpiryReportsIntroProps } from '@/features/product-expiry/types/expiry-reports-ui.types';
import { Link } from '@/i18n/navigation';

/**
 * What the reports page is for, in a few lines: a report is made from a batch that expired or is
 * about to, waits for approval and, once approved, adjusts the stock. It says who approves, as the
 * reader sees it (their own reports wait for them, or for the owner).
 */
export function ExpiryReportsIntro({ subdomain, canApprove }: ExpiryReportsIntroProps) {
  const t = useTranslations('store.productExpiry.reportsPage');

  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-md bg-muted/40 px-3 py-3">
      <p className="flex min-w-0 flex-1 items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        <span>
          {t('introHowItWorks')} {canApprove ? t('introCanApprove') : t('introWaiting')}
        </span>
      </p>
      <Button asChild size="sm" variant="outline" className="max-md:w-full">
        <Link href={`/stores/${subdomain}/products/expiry`}>{t('goToExpiry')}</Link>
      </Button>
    </div>
  );
}
