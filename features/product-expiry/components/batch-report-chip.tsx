'use client';

import { Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import type { BatchReportChipProps } from '@/features/product-expiry/types/batch-report-state.types';
import { getBatchReportState } from '@/features/product-expiry/utils/get-batch-report-state';

/** "Reporte pendiente" next to the status of a batch that has a report waiting for approval; nothing otherwise. */
export function BatchReportChip({ batch }: BatchReportChipProps) {
  const t = useTranslations('store.productExpiry');
  const { pending } = getBatchReportState(batch);

  if (!pending) return null;

  return (
    <Badge size="sm" variant="info">
      <Flag className="size-3" />
      {t('reportState.pending')}
    </Badge>
  );
}
