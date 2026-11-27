'use client';

import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Text } from '@/features/global/components/typography/text/text';
import { useExpiryPermissions } from '@/features/product-expiry/hooks/use-expiry-permissions';
import type { BatchReportHintProps } from '@/features/product-expiry/types/batch-report-state.types';
import { getBatchReportState } from '@/features/product-expiry/utils/get-batch-report-state';
import { blocksSales } from '@/features/product-expiry/utils/lot-under-review';

/**
 * What to do with a batch, in a sentence, for the phone (where a table has no room to explain):
 * report it when it expired or is about to, approve the report that is waiting, or wait for who
 * approves it. It says only what this user can do: someone who cannot report is not told to.
 */
export function BatchReportHint({ batch }: BatchReportHintProps) {
  const t = useTranslations('store.productExpiry.reportHint');
  const { canReport, canApprove } = useExpiryPermissions();
  const { pending, needsAttention } = getBatchReportState(batch);

  // A pending report of a type that stops the sales of the lot says so; a correction does not
  const blocking = pending ? blocksSales(pending.type) : false;

  const key = pending
    ? canApprove
      ? blocking
        ? 'pendingBlockingCanApprove'
        : 'pendingCanApprove'
      : blocking
        ? 'pendingBlockingWaiting'
        : 'pendingWaiting'
    : needsAttention && canReport
      ? batch.expiryStatus === 'EXPIRED'
        ? 'expired'
        : 'nearExpiry'
      : null;

  if (!key) return null;

  return (
    <Text role="note" size="caption" className="flex items-start gap-2 rounded-md bg-muted/50 px-3 py-2 md:hidden">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      {t(key)}
    </Text>
  );
}
