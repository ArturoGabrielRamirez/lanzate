'use client';

import { Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { LotUnderReviewBadge } from '@/features/product-expiry/components/lot-under-review-badge';
import { BATCH_REPORT_PENDING_TONE } from '@/features/product-expiry/constants/expiry-status-tone.constants';
import type { BatchReportChipProps } from '@/features/product-expiry/types/batch-report-state.types';
import { getBatchReportState } from '@/features/product-expiry/utils/get-batch-report-state';
import { blocksSales } from '@/features/product-expiry/utils/lot-under-review';

/**
 * What a pending report says next to the status of its batch. If the report stops the sales of the
 * lot (see `blocksSales`) it says so, "En revisión", with the explanation that it is not sold until
 * the report is closed; any other pending report (a quantity correction) only says it is pending.
 * Nothing when there is no pending report.
 */
export function BatchReportChip({ batch }: BatchReportChipProps) {
  const t = useTranslations('store.productExpiry');
  const { pending } = getBatchReportState(batch);

  if (!pending) return null;

  if (blocksSales(pending.type)) return <LotUnderReviewBadge adjustments={batch.adjustments} />;

  return (
    <StatusBadge tone={BATCH_REPORT_PENDING_TONE}>
      <Flag className="size-3" />
      {t('reportState.pending')}
    </StatusBadge>
  );
}
