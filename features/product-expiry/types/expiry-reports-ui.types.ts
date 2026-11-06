import type { SerializableBatchAdjustmentWithContext } from '@/features/product-expiry/types/product-expiry.types';

/** A report of the list, as it reaches the client. */
export type RecentReportRow = SerializableBatchAdjustmentWithContext;

export interface ExpiryReportsContainerProps {
  adjustments: SerializableBatchAdjustmentWithContext[];
  total: number;
  subdomain: string;
  isOwnerOrAdmin: boolean;
}

export interface ExpiryPendingReportsNoticeProps {
  /** Reports of the store waiting for approval; the notice is not drawn without any. */
  count: number;
  subdomain: string;
  /** Who can approve is told the reports wait for them; the rest, that they wait for who approves. */
  canApprove: boolean;
}

export interface ExpiryReportsIntroProps {
  subdomain: string;
  canApprove: boolean;
}

export interface RecentReportsDialogProps {
  subdomain: string;
  isOwnerOrAdmin: boolean;
  /** Reports waiting for approval, shown on the button that opens the dialog. */
  pendingCount?: number;
}

export interface ExpiryReportsFiltersProps {
  /** Reports waiting for approval, shown next to "Pendientes". */
  pendingCount: number;
}
