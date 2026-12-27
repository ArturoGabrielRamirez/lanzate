'use client';

import { useTranslations } from 'next-intl';

import { DetailList, DetailListItem } from '@/features/global/components/detail-list/detail-list';
import { Money } from '@/features/global/components/money/money';
import { Text } from '@/features/global/components/typography/text/text';
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date';
import type { ExpiryReportDetailProps } from '@/features/product-expiry/types/expiry-reports-ui.types';
import { isWithdrawnReport } from '@/features/product-expiry/utils/report-status';

/**
 * What a report row adds to its columns once it is expanded: the reason the reporter wrote (the
 * report has no separate notes), the loss amount when there is one, the lot's quantity, and who
 * did what and when (reported, approved, rejected or withdrawn, with the rejection reason).
 */
export function ExpiryReportDetail({ adjustment }: ExpiryReportDetailProps) {
  const t = useTranslations('store.productExpiry.reportsPage.detail');
  const isWithdrawn = isWithdrawnReport(adjustment);
  const whoAndWhen = (person: { displayName: string | null; username: string }, date: string | null) =>
    t('whoAndWhen', { name: person.displayName ?? person.username, date: formatDisplayDateTime(date) });

  return (
    <DetailList className="bg-muted/30 px-4 py-2">
      <DetailListItem title={t('reason')}>
        <Text as="p" size="sm" tone="inherit" className="whitespace-pre-wrap break-words">
          {adjustment.reason}
        </Text>
      </DetailListItem>
      {adjustment.costAmount !== null && (
        <DetailListItem title={t('loss')} value={<Money amount={adjustment.costAmount} />} />
      )}
      <DetailListItem title={t('batchQuantity')} value={t('batchQuantityValue', { count: adjustment.batch.quantity })} />
      <DetailListItem title={t('reportedBy')} value={whoAndWhen(adjustment.reportedBy, adjustment.createdAt)} />
      {adjustment.approvedBy && (
        <DetailListItem title={t('approvedBy')} value={whoAndWhen(adjustment.approvedBy, adjustment.approvedAt)} />
      )}
      {adjustment.rejectedBy && (
        <DetailListItem
          title={t(isWithdrawn ? 'withdrawnBy' : 'rejectedBy')}
          value={whoAndWhen(adjustment.rejectedBy, adjustment.rejectedAt)}
        />
      )}
      {adjustment.rejectionReason && (
        <DetailListItem title={t(isWithdrawn ? 'withdrawalReason' : 'rejectionReason')}>
          <Text as="p" size="sm" tone="inherit" className="whitespace-pre-wrap break-words">
            {adjustment.rejectionReason}
          </Text>
        </DetailListItem>
      )}
    </DetailList>
  );
}
