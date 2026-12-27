'use client';

import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { Text } from '@/features/global/components/typography/text/text';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { formatNumber } from '@/features/global/utils/format-currency';
import { formatDisplayDate } from '@/features/global/utils/format-display-date';
import { BatchReportChip } from '@/features/product-expiry/components/batch-report-chip';
import { BatchReportHint } from '@/features/product-expiry/components/batch-report-hint';
import { BatchRowActions } from '@/features/product-expiry/components/batch-row-actions';
import { BATCH_ROW_GRID_CLASSNAME } from '@/features/product-expiry/constants';
import { EXPIRY_DATE_TIME_ZONE } from '@/features/product-expiry/constants/defaults';
import { BATCH_PENDING_CREDIT_TONE, EXPIRY_STATUS_TONE } from '@/features/product-expiry/constants/expiry-status-tone.constants';
import type { BatchTableRowProps } from '@/features/product-expiry/types/batch-table-row.types';
import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';

/**
 * One batch as a row of the batches table, like the rows of the other lists. On a phone only the
 * first column and the actions show, so the rest of the data goes under the batch code.
 */
export function BatchTableRow({ batch, storeId, subdomain, isOwnerOrAdmin }: BatchTableRowProps) {
  const t = useTranslations('store.productExpiry');
  const isMobile = useIsMobile();

  const variantSku = batch.variant ? variantDisplaySku(batch.variant) : null;
  const expiryDate = formatDisplayDate(batch.expiryDate, EXPIRY_DATE_TIME_ZONE);
  const productLine = [batch.product.name, variantSku].filter(Boolean).join(' · ');

  const statusBadges = (
    <div className="flex flex-wrap items-center gap-1">
      <StatusBadge tone={EXPIRY_STATUS_TONE[batch.expiryStatus]}>
        {t(`status.${batch.expiryStatus}` as Parameters<typeof t>[0])}
      </StatusBadge>
      {batch.holdStatus === 'PENDING_CREDIT' && (
        <StatusBadge tone={BATCH_PENDING_CREDIT_TONE}>{t('status.PENDING_CREDIT')}</StatusBadge>
      )}
      <BatchReportChip batch={batch} />
    </div>
  );

  return (
    <IndustrialTableRow gridClassName={BATCH_ROW_GRID_CLASSNAME}>
      {/* Col 1: batch code, with the product and the variant under it */}
      <BaseCardHeader
        icon={<Package className="size-5 text-muted-foreground" />}
        title={<Text as="span" size="sm" mono>{batch.batchCode ?? '—'}</Text>}
        description={
          isMobile ? (
            <span className="flex flex-col gap-1">
              <span>{productLine}</span>
              <span>
                {[
                  batch.branch.name,
                  `${t('table.quantity')}: ${formatNumber(batch.quantity)}`,
                  `${t('table.expiryDate')}: ${expiryDate}`,
                ].join(' · ')}
              </span>
              {statusBadges}
              <BatchReportHint batch={batch} />
            </span>
          ) : (
            productLine
          )
        }
      />

      {!isMobile && (
        <BaseCardContent className="flex items-center justify-center">
          <Text as="span" size="caption" truncate>{batch.branch.name}</Text>
        </BaseCardContent>
      )}

      {!isMobile && (
        <BaseCardContent className="flex items-center justify-center">
          <Text as="span" size="sm" tabular>{formatNumber(batch.quantity)}</Text>
        </BaseCardContent>
      )}

      {!isMobile && (
        <BaseCardContent className="flex items-center justify-center">{statusBadges}</BaseCardContent>
      )}

      {!isMobile && (
        <BaseCardContent className="flex flex-col items-center justify-center gap-0.5">
          <Text as="span" size="caption" tabular>{expiryDate}</Text>
          <Text as="span" size="2xs" tabular>{`${t('table.receivedAt')}: ${formatDisplayDate(batch.receivedAt)}`}</Text>
        </BaseCardContent>
      )}

      <BaseCardFooter align="center" className="gap-1.5">
        <BatchRowActions batch={batch} storeId={storeId} subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} />
      </BaseCardFooter>
    </IndustrialTableRow>
  );
}
