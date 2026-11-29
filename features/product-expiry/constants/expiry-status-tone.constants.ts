import type { StatusTone } from '@/features/global/types/status-badge.types';
import type { BatchAdjustmentStatusKey, ExpiryStatus } from '@/features/product-expiry/types/product-expiry.types';

/** Tone of the status badge of a lot (and of a product, by its worst lot). */
export const EXPIRY_STATUS_TONE: Record<ExpiryStatus, StatusTone> = {
  OK: 'success',
  NEAR_EXPIRY: 'warning',
  EXPIRED: 'danger',
};

/** "En revisión": a pending report stops the sales of the lot (informational, the report decides). */
export const LOT_UNDER_REVIEW_TONE: StatusTone = 'info';

/** "Reporte pendiente": a pending report that does not stop the sales (a quantity correction). */
export const BATCH_REPORT_PENDING_TONE: StatusTone = 'info';

/** "Crédito pendiente": the lot waits for the supplier's credit. */
export const BATCH_PENDING_CREDIT_TONE: StatusTone = 'info';

/** "Desfase": stock and lots of the product don't match somewhere. */
export const STOCK_GAP_TONE: StatusTone = 'warning';

/**
 * Tone of the status badge of a lot report. "Withdrawn" is a rejected report closed by its own
 * reporter (`rejectedById === reportedById`), so it is not an error: muted, not danger.
 */
export const BATCH_ADJUSTMENT_STATUS_TONE: Record<BatchAdjustmentStatusKey, StatusTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  WITHDRAWN: 'muted',
};
