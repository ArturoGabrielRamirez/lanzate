import type { BadgeVariant } from '@/features/global/types/badge.types';
import type { StatusTone } from '@/features/global/types/status-badge.types';
import { BATCH_ADJUSTMENT_STATUS_TONE } from '@/features/product-expiry/constants/expiry-status-tone.constants';
import type { BatchAdjustmentStatusKey } from '@/features/product-expiry/types/product-expiry.types';

/**
 * How a lot report's status reads (bloque 4): pending, approved, rejected by
 * an approver, or withdrawn by whoever filed it. Keys under
 * store.productExpiry.recentReports.
 */
export function reportStatusDisplay(adjustment: {
  status: string;
  reportedById: string;
  rejectedById?: string | null;
}): { labelKey: string; variant: BadgeVariant; key: BatchAdjustmentStatusKey; tone: StatusTone } {
  if (adjustment.status === 'PENDING') {
    return { labelKey: 'recentReports.statusPending', variant: 'warning', key: 'PENDING', tone: BATCH_ADJUSTMENT_STATUS_TONE.PENDING };
  }
  if (adjustment.status === 'APPROVED') {
    return { labelKey: 'recentReports.statusApproved', variant: 'success', key: 'APPROVED', tone: BATCH_ADJUSTMENT_STATUS_TONE.APPROVED };
  }
  return adjustment.rejectedById === adjustment.reportedById
    ? { labelKey: 'recentReports.statusWithdrawn', variant: 'muted', key: 'WITHDRAWN', tone: BATCH_ADJUSTMENT_STATUS_TONE.WITHDRAWN }
    : { labelKey: 'recentReports.statusRejected', variant: 'danger', key: 'REJECTED', tone: BATCH_ADJUSTMENT_STATUS_TONE.REJECTED };
}

/** Whether a closed report was withdrawn by its own reporter (vs rejected by an approver). */
export function isWithdrawnReport(adjustment: { status: string; reportedById: string; rejectedById?: string | null }): boolean {
  return adjustment.status === 'REJECTED' && adjustment.rejectedById === adjustment.reportedById;
}
