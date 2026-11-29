import type { SerializableBatchAdjustmentWithContext } from '@/features/product-expiry/types/product-expiry.types';

/** A report of the list, as it reaches the client. */
export type RecentReportRow = SerializableBatchAdjustmentWithContext;

export interface ExpiryReportsContainerProps {
  adjustments: SerializableBatchAdjustmentWithContext[];
  total: number;
  /** Page and page size the server read (`parseExpiryReportsParams`), for the footer. */
  page: number;
  pageSize: number;
  subdomain: string;
  isOwnerOrAdmin: boolean;
}

export interface ExpiryReportsFooterProps {
  total: number;
  page: number;
  pageSize: number;
}

export interface ExpiryReportCardRowProps {
  adjustment: SerializableBatchAdjustmentWithContext;
  subdomain: string;
  isOwnerOrAdmin: boolean;
}

export interface ExpiryReportDetailProps {
  adjustment: SerializableBatchAdjustmentWithContext;
}

export interface ParsedExpiryReportsParams {
  page: number;
  pageSize: number;
  /** The search params with `page` and `pageSize` replaced by the parsed values. */
  query: Record<string, string | string[] | undefined>;
}

export interface LoadedExpiryReportsPage {
  /** The action's response (of the clamped page when the asked one was past the end). */
  result: Awaited<ReturnType<typeof import('@/features/product-expiry/actions/get-batch-adjustments-by-store.action').getBatchAdjustmentsByStoreAction>>;
  /** Effective page: the asked one, or the last when it was past the end. */
  page: number;
  pageSize: number;
}

export interface ExpiryReportsBatchBannerProps {
  batchId?: string;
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
