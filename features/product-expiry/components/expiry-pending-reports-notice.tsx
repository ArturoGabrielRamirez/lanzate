import { ClipboardCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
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
    <BaseSurface
      role="status"
      variant="warning"
      padding="sm"
      rounded="control"
      className="flex flex-wrap items-center justify-between gap-2 px-3"
    >
      <Text size="xs" tone="inherit" className="flex min-w-0 items-center gap-2">
        <ClipboardCheck className="size-4 shrink-0 text-yellow-600 dark:text-yellow-400" />
        {canApprove ? t('canApprove', { count }) : t('waiting', { count })}
      </Text>
      <Button asChild size="sm" variant={canApprove ? 'warning' : 'outline'} className="max-md:w-full">
        <Link href={`/stores/${subdomain}/products/expiry/reports?status=PENDING`}>
          {canApprove ? t('review') : t('view')}
        </Link>
      </Button>
    </BaseSurface>
  );
}
