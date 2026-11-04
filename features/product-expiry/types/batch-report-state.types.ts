import type { ProductBatchRow } from '@/features/product-expiry/types/product-expiry.types';

/** The latest report (adjustment) of a batch, as the batch rows carry it. */
export type BatchLatestAdjustment = NonNullable<ProductBatchRow['adjustments']>[number];

/** Where a batch stands in the report flow, worked out once for every place that draws it. */
export interface BatchReportState {
  /** No units left: the batch only keeps its history. */
  isClosed: boolean;
  /** Waiting for the supplier's credit after an approved claim. */
  isOnHold: boolean;
  latest: BatchLatestAdjustment | null;
  /** The latest report, when it is waiting for approval. */
  pending: BatchLatestAdjustment | null;
  /** The latest report, when it was approved. */
  approved: BatchLatestAdjustment | null;
  /** An active batch that expired or is about to, with no report yet: what the person should do is report it. */
  needsAttention: boolean;
}

export interface BatchReportChipProps {
  batch: ProductBatchRow;
}

export interface BatchReportHintProps {
  batch: ProductBatchRow;
}
