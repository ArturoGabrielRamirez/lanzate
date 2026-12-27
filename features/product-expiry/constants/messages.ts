/**
 * Product Expiry Messages Constants
 *
 * Translation keys for product expiry batch operations.
 * Values are next-intl keys — clients call t(key) to display the translated string.
 */

import type { InitialLotsError } from '@/features/product-expiry/types';

export const PRODUCT_EXPIRY_SUCCESS_MESSAGES = {
  BATCH_CREATED: 'success.productExpiry.batchCreated',
  BATCH_REPORTED: 'success.productExpiry.batchReported',
  BATCH_ADJUSTMENT_UPDATED: 'success.productExpiry.batchAdjustmentUpdated',
  BATCH_ADJUSTMENT_APPROVED: 'success.productExpiry.batchAdjustmentApproved',
  BATCH_HOLD_RESOLVED: 'success.productExpiry.batchHoldResolved',
  VARIANTS_FETCHED: 'success.productExpiry.variantsFetched',
  ADJUSTMENTS_FETCHED: 'success.productExpiry.batchAdjustmentsFetched',
  PENDING_COUNT_FETCHED: 'success.productExpiry.pendingAdjustmentsCountFetched',
  TRACKED_PRODUCTS_FETCHED: 'success.productExpiry.trackedProductsFetched',
  UNTRACKED_PRODUCTS_FETCHED: 'success.productExpiry.untrackedProductsFetched',
  UNTRACKED_COUNT_FETCHED: 'success.productExpiry.untrackedCountFetched',
  UNTRACKED_STOCK_DECLARED: 'success.productExpiry.untrackedStockDeclared',
  STOCK_RECONCILED: 'success.productExpiry.stockReconciled',
  TRACKING_ENABLED: 'success.productExpiry.expiryTrackingEnabled',
  TRACKING_DISABLED: 'success.productExpiry.expiryTrackingDisabled',
  BATCH_ADJUSTMENT_REJECTED: 'success.productExpiry.batchAdjustmentRejected',
  BATCH_REPORT_WITHDRAWN: 'success.productExpiry.batchReportWithdrawn',
  EXPIRY_ACTIVATED_WITH_LOTS: 'success.productExpiry.expiryActivatedWithLots',
} as const;

export const PRODUCT_EXPIRY_ERROR_MESSAGES = {
  UNAUTHORIZED: 'errors.productExpiry.unauthorized',
  BATCH_NOT_FOUND: 'errors.productExpiry.batchNotFound',
  ADJUSTMENT_NOT_FOUND: 'errors.productExpiry.adjustmentNotFound',
  BATCH_ALREADY_APPROVED: 'errors.productExpiry.batchAlreadyApproved',
  BATCH_ALREADY_REPORTED: 'errors.productExpiry.batchAlreadyReported',
  BATCH_BRANCH_ARCHIVED: 'errors.productExpiry.batchBranchArchived',
  BATCH_BRANCH_CLOSED: 'errors.productExpiry.batchBranchClosed',
  BATCH_TARGET_DELETED: 'errors.productExpiry.batchTargetDeleted',
  BATCH_MOVED_MEANWHILE: 'errors.productExpiry.batchMovedMeanwhile',
  BATCH_NOT_ON_HOLD: 'errors.productExpiry.batchNotOnHold',
  CREDITED_QUANTITY_EXCEEDS_BATCH: 'errors.productExpiry.creditedQuantityExceedsBatch',
  PRODUCT_HAS_UNTRACKED_STOCK: 'errors.productExpiry.productHasUntrackedStock',
  PRODUCT_HAS_ACTIVE_BATCHES: 'errors.productExpiry.productHasActiveBatches',
  UNLIMITED_STOCK_WITH_LOTS: 'errors.productExpiry.unlimitedStockWithLots',
  PRODUCT_NOT_TRACKING_EXPIRY: 'errors.productExpiry.productNotTrackingExpiry',
  CORRECTED_QUANTITY_REQUIRED: 'errors.productExpiry.correctedQuantityRequired',
  CREATE_FAILED: 'errors.productExpiry.createFailed',
  ACTION_FAILED: 'errors.productExpiry.actionFailed',
  OWNER_PENDING_DELETION: 'errors.productExpiry.ownerPendingDeletion',
  STOCK_LOT_GAP_CHANGED: 'errors.productExpiry.stockLotGapChanged',
  PRODUCT_ALREADY_TRACKING_EXPIRY: 'errors.productExpiry.productAlreadyTrackingExpiry',
  INITIAL_LOTS_MISSING: 'errors.productExpiry.initialLotsMissing',
  INITIAL_LOTS_SUM_MISMATCH: 'errors.productExpiry.initialLotsSumMismatch',
  INITIAL_LOTS_UNEXPECTED: 'errors.productExpiry.initialLotsUnexpected',
  INITIAL_LOT_DATE_INVALID: 'errors.productExpiry.initialLotDateInvalid',
  INITIAL_LOT_DATE_IN_PAST: 'errors.productExpiry.initialLotDateInPast',
  INITIAL_LOTS_GAP_NOT_DECLARABLE: 'errors.productExpiry.initialLotsGapNotDeclarable',
  INITIAL_LOTS_INVALID_QUANTITY: 'errors.productExpiry.initialLotsInvalidQuantity',
  INITIAL_LOTS_TOO_MANY_PER_GAP: 'errors.productExpiry.initialLotsTooManyPerGap',
  RESERVED_UNITS_IN_USE: 'errors.productExpiry.reservedUnitsInUse',
  REPORT_ALREADY_REJECTED: 'errors.productExpiry.reportAlreadyRejected',
  REJECTION_REASON_REQUIRED: 'errors.productExpiry.rejectionReasonRequired',
  REPORT_NOT_YOURS: 'errors.productExpiry.reportNotYours',
  UNTRACKED_QUANTITY_EXCEEDED: 'errors.productExpiry.untrackedQuantityExceeded',
  RECONCILE_BELOW_RESERVED: 'errors.productExpiry.reconcileBelowReserved',
} as const;

/**
 * Error message key of each code validateInitialLots can return. NO_GAPS is the same case as a
 * gap that changed meanwhile: the person reloads the preview and activates directly.
 */
export const INITIAL_LOT_ERROR_CODE_TO_MESSAGE = {
  NO_GAPS: PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED,
  GAP_NOT_DECLARABLE: PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_GAP_NOT_DECLARABLE,
  MISSING_LOTS: PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_MISSING,
  UNEXPECTED_LOT: PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_UNEXPECTED,
  SUM_MISMATCH: PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_SUM_MISMATCH,
  TOO_MANY_LOTS: PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_TOO_MANY_PER_GAP,
  INVALID_QUANTITY: PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_INVALID_QUANTITY,
  INVALID_DATE: PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOT_DATE_INVALID,
  DATE_IN_PAST: PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOT_DATE_IN_PAST,
} as const satisfies Record<InitialLotsError['code'], string>;
