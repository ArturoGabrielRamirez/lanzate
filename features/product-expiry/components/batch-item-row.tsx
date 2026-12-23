'use client';

import { useTranslations } from 'next-intl';

import { Text } from '@/features/global/components/typography/text/text';
import { formatDisplayDate } from '@/features/global/utils/format-display-date';
import { BatchReportChip } from '@/features/product-expiry/components/batch-report-chip';
import { BatchReportHint } from '@/features/product-expiry/components/batch-report-hint';
import { BatchRowActions } from '@/features/product-expiry/components/batch-row-actions';
import { ExpiryStatusBadge } from '@/features/product-expiry/components/expiry-status-badge';
import { EXPIRY_DATE_TIME_ZONE } from '@/features/product-expiry/constants/defaults';
import type { BatchSubRowProps } from '@/features/product-expiry/types';
import type { BatchItemDetail } from '@/features/product-expiry/types/expiry-list.types';
import { getVariantDisplayLabel } from '@/features/product-expiry/utils/get-variant-display-label';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

/**
 * One lot of a tracked product on a phone. There is no room for columns, so each lot is a small
 * panel, the same boxed look as the variants of /products: code and variant on top, the status
 * badges under them, the data in a two-column grid, and the actions (with the sentence that says
 * what to do) on their own lines.
 */
export function BatchItemRow({ batch, storeId, subdomain, isOwnerOrAdmin }: BatchSubRowProps) {
  const t = useTranslations('store.productExpiry.trackedSection.subColumns');

  const details: BatchItemDetail[] = [
    { key: 'qty', label: t('qty'), value: `${batch.quantity} u.` },
    { key: 'expiry', label: t('expiry'), value: formatDisplayDate(batch.expiryDate, EXPIRY_DATE_TIME_ZONE) },
    { key: 'branch', label: t('branch'), value: batch.branchName, className: 'col-span-2' },
  ];

  return (
    <div className="flex flex-col gap-3 rounded-none border border-border/50 bg-background/50 p-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <Text as="span" size="xs" mono tone="foreground" weight="semibold" truncate>{batch.batchCode ?? '—'}</Text>
        {batch.variant && (
          <Link
            href={`/stores/${subdomain}/products/${batch.productId}/variants/${batch.variant.id}`}
            className="truncate text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            {getVariantDisplayLabel(batch.variant)}
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <ExpiryStatusBadge status={batch.expiryStatus} />
        <BatchReportChip batch={batch} />
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        {details.map((detail) => (
          <div key={detail.key} className={cn('flex min-w-0 flex-col', detail.className)}>
            <dt className="text-xs text-muted-foreground">{detail.label}</dt>
            <dd className="truncate text-sm font-medium text-foreground">{detail.value}</dd>
          </div>
        ))}
      </dl>

      <BatchReportHint batch={batch} />
      <BatchRowActions
        batch={batch}
        storeId={storeId}
        subdomain={subdomain}
        isOwnerOrAdmin={isOwnerOrAdmin}
      />
    </div>
  );
}
