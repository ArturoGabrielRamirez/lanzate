'use client';

import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useExpiryPermissions } from '@/features/product-expiry/hooks/use-expiry-permissions';
import type { BatchReportHintProps } from '@/features/product-expiry/types/batch-report-state.types';
import { getBatchReportState } from '@/features/product-expiry/utils/get-batch-report-state';

/**
 * What to do with a batch, in a sentence, for the phone (where a table has no room to explain):
 * report it when it expired or is about to, approve the report that is waiting, or wait for who
 * approves it. It says only what this user can do: someone who cannot report is not told to.
 */
export function BatchReportHint({ batch }: BatchReportHintProps) {
  const t = useTranslations('store.productExpiry.reportHint');
  const { canReport, canApprove } = useExpiryPermissions();
  const { pending, needsAttention } = getBatchReportState(batch);

  const key = pending
    ? canApprove
      ? 'pendingCanApprove'
      : 'pendingWaiting'
    : needsAttention && canReport
      ? batch.expiryStatus === 'EXPIRED'
        ? 'expired'
        : 'nearExpiry'
      : null;

  if (!key) return null;

  return (
    <p role="note" className="flex items-start gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground md:hidden">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      {t(key)}
    </p>
  );
}
