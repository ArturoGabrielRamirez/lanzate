import { ClipboardCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import type { ExpiryPendingReportsNoticeProps } from '@/features/product-expiry/types/expiry-reports-ui.types';
import { Link } from '@/i18n/navigation';

/**
 * A line at the top of the expiry page saying how many reports wait for approval, with the way to
 * them (the reports page already filtered on the pending ones). It does not say "approve" to who
 * cannot approve: for them the reports wait for someone else, and the link is only to follow them.
 */
export function ExpiryPendingReportsNotice({ count, subdomain, canApprove }: ExpiryPendingReportsNoticeProps) {
  const t = useTranslations('store.productExpiry.pendingNotice');

  if (count <= 0) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2"
    >
      <p className="flex min-w-0 items-center gap-2 text-sm">
        <ClipboardCheck className="size-4 shrink-0 text-primary" />
        {canApprove ? t('canApprove', { count }) : t('waiting', { count })}
      </p>
      <Button asChild size="sm" variant={canApprove ? 'default' : 'outline'} className="max-md:w-full">
        <Link href={`/stores/${subdomain}/products/expiry/reports?status=PENDING`}>
          {canApprove ? t('review') : t('view')}
        </Link>
      </Button>
    </div>
  );
}
