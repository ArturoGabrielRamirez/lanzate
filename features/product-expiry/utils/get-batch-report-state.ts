import type { BatchReportState } from '@/features/product-expiry/types/batch-report-state.types';
import type { ProductBatchRow } from '@/features/product-expiry/types/product-expiry.types';

/**
 * Where a batch stands in the report flow. The rows, the chip and the hint all read it from here,
 * so what a batch needs ("report it", "waiting for approval") cannot differ from one view to
 * another.
 */
export function getBatchReportState(
  batch: Pick<ProductBatchRow, 'quantity' | 'holdStatus' | 'expiryStatus' | 'adjustments'>,
): BatchReportState {
  const isClosed = batch.quantity === 0;
  const isOnHold = batch.holdStatus === 'PENDING_CREDIT';
  const latest = batch.adjustments?.[0] ?? null;
  const pending = latest?.status === 'PENDING' ? latest : null;
  const approved = latest?.status === 'APPROVED' ? latest : null;
  const needsAttention =
    !isClosed && !isOnHold && !pending && (batch.expiryStatus === 'EXPIRED' || batch.expiryStatus === 'NEAR_EXPIRY');

  return { isClosed, isOnHold, latest, pending, approved, needsAttention };
}
