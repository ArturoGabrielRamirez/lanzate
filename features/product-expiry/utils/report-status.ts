import type { BadgeVariant } from '@/features/global/types/badge.types';

/**
 * How a lot report's status reads (bloque 4): pending, approved, rejected by
 * an approver, or withdrawn by whoever filed it. Keys under
 * store.productExpiry.recentReports.
 */
export function reportStatusDisplay(adjustment: {
  status: string;
  reportedById: string;
  rejectedById?: string | null;
}): { labelKey: string; variant: BadgeVariant } {
  if (adjustment.status === 'PENDING') return { labelKey: 'recentReports.statusPending', variant: 'warning' };
  if (adjustment.status === 'APPROVED') return { labelKey: 'recentReports.statusApproved', variant: 'success' };
  return adjustment.rejectedById === adjustment.reportedById
    ? { labelKey: 'recentReports.statusWithdrawn', variant: 'muted' }
    : { labelKey: 'recentReports.statusRejected', variant: 'danger' };
}

/** Whether a closed report was withdrawn by its own reporter (vs rejected by an approver). */
export function isWithdrawnReport(adjustment: { status: string; reportedById: string; rejectedById?: string | null }): boolean {
  return adjustment.status === 'REJECTED' && adjustment.rejectedById === adjustment.reportedById;
}
