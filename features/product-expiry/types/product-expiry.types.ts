/**
 * Product Expiry Feature Types
 *
 * All types for the product expiry batch management feature.
 * Derived from Prisma types — no manually duplicated interfaces.
 */

import type { MessageValues, PrismaTransactionClient } from '@/features/global/types';

import type {
  Prisma,
  ProductBatch,
  BatchAdjustment,
  BatchAdjustmentType,
  BatchAdjustmentStatus,
  BatchHoldStatus,
  OrderPaymentStatus,
  ProductStatus,
} from '@prisma/client';
import type { ReactNode } from 'react';


// ─── Prisma Type Re-exports ───────────────────────────────────────────────────

export type { ProductBatch, BatchAdjustment };
export { BatchAdjustmentType, BatchAdjustmentStatus, BatchHoldStatus } from '@prisma/client';

/**
 * BatchAdjustment shape accepted by the report/approval dialogs —
 * loosens costAmount/createdAt/approvedAt to also accept their serialized
 * form (plain number/string), since these dialogs are opened both from a
 * live server-rendered BatchAdjustment (batch-row-actions.tsx) and from a
 * server action response that already converted Decimal/Date before
 * crossing the client boundary (recent-reports-dialog.tsx). Every read of
 * these fields in the dialog bodies already uses generic coercion
 * (`Number(...)`, `formatShortDate` which accepts `Date | string`), so this
 * is a type-only accommodation, not a behavior change.
 */
export type SerializableBatchAdjustment = Omit<BatchAdjustment, 'costAmount' | 'createdAt' | 'approvedAt' | 'rejectedAt'> & {
  costAmount: number | BatchAdjustment['costAmount'];
  createdAt: string | BatchAdjustment['createdAt'];
  approvedAt: string | BatchAdjustment['approvedAt'];
  rejectedAt?: string | BatchAdjustment['rejectedAt'];
  /** Who rejected or withdrew it, when the caller loaded it (bloque 4). */
  rejectedBy?: { displayName: string | null; username: string } | null;
};

// ─── Expiry Status ────────────────────────────────────────────────────────────

/**
 * Computed expiry status — never stored in the database.
 * Derived at read time from expiryDate vs. today + effectiveThresholdDays.
 */
export type ExpiryStatus = 'EXPIRED' | 'NEAR_EXPIRY' | 'OK';

/** The state a lot report reads as: the three statuses plus "withdrawn" (rejected by its own reporter). */
export type BatchAdjustmentStatusKey = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';

/** A batch classified as EXPIRED or NEAR_EXPIRY by classifyStoreBatchAlertsService, with enough display info for consumers. */
export interface ClassifiedBatchAlert {
  id: string;
  batchCode: string | null;
  quantity: number;
  expiryDate: Date;
  productName: string;
  /** Archived or draft products aren't sold, but their lots still count (sales-bajo-archived-product-lots.md). */
  productStatus: ProductStatus;
}

export interface ClassifiedStoreBatchAlerts {
  expired: ClassifiedBatchAlert[];
  nearExpiry: ClassifiedBatchAlert[];
}

// ─── Enriched Batch Types ─────────────────────────────────────────────────────

/** ProductBatch with its computed expiry status appended */
export type ProductBatchWithStatus = ProductBatch & {
  expiryStatus: ExpiryStatus;
};

/** ProductBatch with all relations for admin UI */
export type ProductBatchWithRelations = Prisma.ProductBatchGetPayload<{
  include: {
    product: {
      include: {
        variants: { select: { id: true; price: true; cost: true } };
      };
    };
    variant: true;
    branch: true;
    adjustments: true;
  };
}>;

/** Combined type used in table rows: relations + computed status */
export type ProductBatchRow = ProductBatchWithRelations & {
  expiryStatus: ExpiryStatus;
};

/**
 * Minimal batch reference for dialogs that only read the batch's current
 * quantity (RenewalApprovalDialog, CorrectionApprovalDialog) — derived from
 * ProductBatchRow via Pick so it can't drift from the real shape. Lets these
 * dialogs be opened from a list context (e.g. a store-wide reports list)
 * where only the BatchAdjustment's own `include` is available, with no need
 * to re-fetch the full relation-laden row.
 */
export type BatchQuantityRef = Pick<ProductBatchRow, 'quantity'>;

/**
 * Minimal batch reference for ReportBatchDialog's suggested-loss-amount
 * calculation (quantity × unit cost/price, falling back from the batch's own
 * variant to the product's first variant) — same minimal-shape intent as
 * BatchQuantityRef above.
 *
 * `cost`/`price` are plain `number` here, NOT the live `Decimal` Prisma
 * returns on ProductVariant — a BatchAdjustment fetched via a server action
 * (get-batch-adjustments-by-store.action.ts) must serialize Decimal to
 * number before crossing the client boundary, so any caller building this
 * from a live ProductBatchRow (e.g. batch-row-actions.tsx) must do the same
 * `.toNumber()` conversion itself before passing it in.
 */
export type ReportBatchPricingContext = {
  id: ProductBatchRow['id'];
  quantity: ProductBatchRow['quantity'];
  variant: { cost: number | null; price: number } | null;
  product: { variants: { cost: number | null; price: number }[] };
};

// ─── Component Prop Types ─────────────────────────────────────────────────────

export interface BatchRowActionsProps {
  batch: ProductBatchRow;
  storeId: string;
  subdomain: string;
  /** Whether the current user is an owner or admin (controls "Registrar baja" visibility) */
  isOwnerOrAdmin: boolean;
}

/**
 * Shared "which dialog opens for this adjustment" dispatch — the underlying
 * logic for both BatchRowActions' non-hold branch (menu items inside its
 * existing kebab) and the store-wide reports list (standalone inline
 * buttons). Keeping the type/status switch in one place means a 6th
 * BatchAdjustmentType only needs updating here, not in two files.
 *
 * `adjustment` is nullable so a caller that must call this hook
 * unconditionally (React's rules of hooks) on a row that might have no
 * adjustment at all can still do so — `dialogs` is simply empty and the
 * open* functions are no-ops in that case.
 */
export interface UseReportRowActionsParams {
  adjustment: SerializableBatchAdjustment | null;
  batch: ReportBatchPricingContext;
  subdomain: string;
}

export interface UseReportRowActionsResult {
  isPending: boolean;
  isApproved: boolean;
  /** Rejected or withdrawn — `openViewApproved` opens it read-only too. */
  isRejected: boolean;
  openEdit: () => void;
  openView: () => void;
  openReview: () => void;
  openViewApproved: () => void;
  /**
   * The actual dialog JSX. Must be rendered OUTSIDE any menu/dropdown content
   * that unmounts on close (e.g. DropDrawerContent) — nesting it inside one
   * causes it to flash open/closed or to leak the closing click to ancestors
   * (see batch-row-actions.tsx, where this is rendered as a sibling of
   * DropDrawer, not inside DropDrawerContent).
   */
  dialogs: ReactNode;
}

export interface ReportRowActionsProps {
  adjustment: SerializableBatchAdjustment;
  batch: ReportBatchPricingContext;
  subdomain: string;
  isOwnerOrAdmin: boolean;
}

export interface ReportRowActionButtonsProps extends ReportRowActionsProps {
  isPending: boolean;
  isRejected: boolean;
  openEdit: () => void;
  openView: () => void;
}

/** Option shown in the variant picker when a product has more than one active variant. */
export type ProductExpiryVariantOption = {
  id: string;
  sku: string;
  attributeValues: { value: string; attribute: { name: string } }[];
};

export interface CreateBatchDialogProps {
  storeId: string;
  subdomain: string;
  productId: string;
  /** Locked variant — used when the caller already knows the variant (e.g. product detail page today). Ignored when `variants` has more than one entry. */
  variantId?: string;
  /** When provided with more than one entry, renders a required variant selector instead of trusting `variantId`. */
  variants?: ProductExpiryVariantOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface ReportBatchDialogProps {
  batch: ReportBatchPricingContext;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingAdjustment?: SerializableBatchAdjustment | null;
}

export interface BatchTableProps {
  batches: ProductBatchRow[];
  storeId: string;
  subdomain: string;
  isOwnerOrAdmin: boolean;
}

export interface BatchTabContentProps {
  productId: string;
  variantId?: string;
  storeId: string;
  subdomain: string;
  children?: ReactNode;
}

export interface BatchListFetcherProps {
  storeId: string;
  subdomain: string;
  searchParams?: Record<string, string | string[] | undefined>;
  isOwnerOrAdmin: boolean;
}

export interface BatchListSkeletonProps {
  count?: number;
}

export interface ExpiryWarningChipProps {
  expiryStatus: ExpiryStatus;
}

// ─── Page Prop Types ──────────────────────────────────────────────────────────

export interface ProductsExpiryPageProps {
  params: Promise<{ locale: string; subdomain: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// ─── Additional Component Prop Types ─────────────────────────────────────────

export interface BatchListEmptyStateProps {
  hasFilters: boolean;
}

export interface BatchProductListFetcherProps {
  productId: string;
  variantId?: string;
  subdomain: string;
  storeId: string;
  isOwnerOrAdmin?: boolean;
}

export interface RenewalApprovalDialogProps {
  adjustment: SerializableBatchAdjustment;
  batch: BatchQuantityRef;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface CorrectionApprovalDialogProps {
  adjustment: SerializableBatchAdjustment;
  batch: BatchQuantityRef;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface ResolveBatchHoldDialogProps {
  batch: ProductBatchRow;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface LotUnderReviewBadgeProps {
  adjustments?: Array<{ status: string; type: string }> | null;
}

export interface ProductNotSellableBadgeProps {
  status: ProductStatus;
}

export interface CloseReportButtonProps {
  adjustmentId: string;
  subdomain: string;
  /** "reject" (approver, reason required) or "withdraw" (the reporter, reason optional). */
  mode: 'reject' | 'withdraw';
  disabled?: boolean;
  /** Called after the report closed — e.g. to close the dialog the button lives in. */
  onClosed?: () => void;
}

export interface ViewAdjustmentDialogProps {
  adjustment: SerializableBatchAdjustment;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readOnly?: boolean;
  variant?: 'claim';
  /** Batch's current quantity — shown only for CORRECCION_CANTIDAD to display the corrected value. */
  batchQuantity?: number;
}

// ─── Action Result Types ──────────────────────────────────────────────────────

export type NearestExpiryBatchResult = {
  expiryStatus: ExpiryStatus;
  expiryDate: string;
} | null;

// ─── Data Layer Param Types ───────────────────────────────────────────────────

/** Params for approveBatchAdjustmentData (DB write). Different from the schema ApproveBatchAdjustmentInput. */
export interface ApproveBatchAdjustmentDataInput {
  adjustmentId: string;
  approvedById: string;
  approvedAt: Date;
  newBatchId?: string | null;
}

export interface CreateBatchAdjustmentInput {
  batchId: string;
  type: BatchAdjustmentType;
  reportedById: string;
  reason: string;
  costAmount?: number | null;
}

/** Params for updateBatchAdjustmentReportData (DB write) — edits a PENDING adjustment in place. */
export interface UpdateBatchAdjustmentReportDataInput {
  adjustmentId: string;
  type: BatchAdjustmentType;
  reason: string;
  costAmount?: number | null;
}

/** Params for createBatchData (DB write). Different from the yup-inferred schema CreateBatchInput. */
export interface CreateBatchDataInput {
  storeId: string;
  productId: string;
  variantId?: string | null;
  branchId: string;
  batchCode?: string | null;
  quantity: number;
  expiryDate: Date;
  receivedAt: Date;
}

export type BatchAdjustmentWithBatch = Prisma.BatchAdjustmentGetPayload<{
  include: { batch: { include: { branch: true } } };
}>;

export interface GetBatchesByProductParams {
  productId: string;
  variantId?: string;
  storeId: string;
}

export interface GetBatchesByStoreFilters {
  status?: ExpiryStatus | 'ALL';
  branchId?: string;
  categoryId?: string;
  page?: number;
}

export interface GetBatchesByStoreParams {
  storeId: string;
  filters?: GetBatchesByStoreFilters;
}

export interface GetBatchesByStoreResult {
  batches: ProductBatchWithRelations[];
  total: number;
  page: number;
  pageSize: number;
}

// ─── Batch Adjustment Reports (store-wide list) ──────────────────────────────

/**
 * A BatchAdjustment enriched with enough batch/reporter/approver context to
 * render a report row (product/variant/branch, who reported/approved it)
 * without a second fetch per row.
 */
export type BatchAdjustmentWithContext = Prisma.BatchAdjustmentGetPayload<{
  include: {
    batch: {
      include: {
        branch: true;
        product: { include: { variants: { select: { id: true; price: true; cost: true } } } };
        variant: true;
      };
    };
    reportedBy: { select: { id: true; username: true; displayName: true } };
    approvedBy: { select: { id: true; username: true; displayName: true } };
    rejectedBy: { select: { id: true; username: true; displayName: true } };
  };
}>;

/**
 * BatchAdjustmentWithContext after crossing a server action boundary
 * (get-batch-adjustments-by-store.action.ts) — every Decimal/Date field,
 * including nested ones on batch/variant/product.variants, converted to a
 * plain number/string. This is the shape components actually receive
 * (recent-reports-dialog.tsx, the /products/expiry/reports table).
 */
export type SerializableBatchAdjustmentWithContext = Omit<BatchAdjustmentWithContext, 'costAmount' | 'createdAt' | 'approvedAt' | 'rejectedAt' | 'batch'> & {
  costAmount: number | null;
  createdAt: string;
  approvedAt: string | null;
  rejectedAt: string | null;
  batch: Omit<BatchAdjustmentWithContext['batch'], 'variant' | 'product'> & {
    variant: (Omit<NonNullable<BatchAdjustmentWithContext['batch']['variant']>, 'price' | 'cost' | 'promotionalPrice'> & {
      price: number;
      cost: number | null;
      promotionalPrice: number | null;
    }) | null;
    product: Omit<BatchAdjustmentWithContext['batch']['product'], 'variants'> & {
      variants: Array<
        Omit<BatchAdjustmentWithContext['batch']['product']['variants'][number], 'price' | 'cost'> & {
          price: number;
          cost: number | null;
        }
      >;
    };
  };
};

export type ExpiryReportsSort = 'createdAt-desc' | 'createdAt-asc' | 'costAmount-desc';

export interface GetBatchAdjustmentsByStoreFilters {
  status?: BatchAdjustmentStatus;
  type?: BatchAdjustmentType;
  branchId?: string;
  /** Scopes the list to a single batch's full history — "Ver historial de este lote" from batch-row-actions.tsx. */
  batchId?: string;
  /** Text of the reports page's search box: matches the product name or the batch code. */
  search?: string;
  /** One of EXPIRY_REPORTS_SORTS; newest first when absent. */
  sort?: ExpiryReportsSort;
  page?: number;
  pageSize?: number;
}

export interface GetBatchAdjustmentsByStoreParams {
  storeId: string;
  filters?: GetBatchAdjustmentsByStoreFilters;
}

export interface GetBatchAdjustmentsByStoreResult {
  adjustments: BatchAdjustmentWithContext[];
  total: number;
  page: number;
  pageSize: number;
}

export interface GetNearestExpiryBatchParams {
  variantId: string;
  branchId: string;
}

export interface UpdateBatchHoldStatusInput {
  batchId: string;
  holdStatus: BatchHoldStatus | null;
}

export interface UpdateBatchQuantityInput {
  batchId: string;
  quantity: number;
}

// ─── Service Layer Input/Result Types ─────────────────────────────────────────

export interface ApproveBatchAdjustmentServiceInput {
  adjustmentId: string;
  approvedById: string;
  isOwnerOrAdmin: boolean;
  storeId: string;
  newExpiryDate?: Date | null;
  newQuantity?: number | null;
}

/** Closes a pending lot report without applying it (bloque 4): REJECT by an approver, WITHDRAW by its reporter. */
export interface RejectBatchAdjustmentServiceInput {
  adjustmentId: string;
  storeId: string;
  userId: string;
  mode: 'REJECT' | 'WITHDRAW';
  isOwnerOrAdmin: boolean;
  reason?: string | null;
}

/** A variant × branch whose stock doesn't match its lots (getStockLotGapsData). */
export interface StockLotGap {
  productId: string;
  variantId: string;
  branchId: string;
  branchName: string;
  /** VariantInventory.quantity */
  stock: number;
  /** SUM of its lots with quantity > 0 */
  lots: number;
}

/** "Cargar como lote": declares stock without a lot as a lot, without moving stock. */
export interface DeclareUntrackedStockServiceInput {
  storeId: string;
  variantId: string;
  branchId: string;
  quantity: number;
  expiryDate: Date;
  batchCode?: string | null;
  createdByUserId: string;
}

/** "Igualar el stock a los lotes": sets stock to SUM(lots), with a movement. */
export interface ReconcileStockToLotsServiceInput {
  storeId: string;
  variantId: string;
  branchId: string;
  /** The stock and lots the user saw — rejected if they changed meanwhile. */
  expectedStock: number;
  expectedLots: number;
  createdByUserId: string;
}

export interface CreateBatchServiceInput {
  storeId: string;
  productId: string;
  variantId?: string | null;
  branchId: string;
  batchCode?: string | null;
  quantity: number;
  expiryDate: Date;
  receivedAt: Date;
  /** Who created it — recorded on the stock movement (A10). */
  createdByUserId?: string | null;
}

export interface GetBatchesByProductServiceInput {
  productId: string;
  variantId?: string;
  storeId: string;
}

export interface GetBatchesByStoreServiceInput {
  storeId: string;
  filters?: GetBatchesByStoreFilters;
}

export interface GetBatchesByStoreServiceResult {
  batches: ProductBatchRow[];
  total: number;
  page: number;
  pageSize: number;
}

export type GetBatchAdjustmentsByStoreServiceInput = GetBatchAdjustmentsByStoreParams;
export type GetBatchAdjustmentsByStoreServiceResult = GetBatchAdjustmentsByStoreResult;

export interface ReportBatchForReviewInput {
  batchId: string;
  storeId: string;
  type: BatchAdjustmentType;
  reportedById: string;
  reason: string;
  costAmount?: number | null;
  isOwnerOrHasManageStock: boolean;
}

export interface UpdateBatchAdjustmentReportServiceInput {
  adjustmentId: string;
  storeId: string;
  type: BatchAdjustmentType;
  reason: string;
  costAmount?: number | null;
  isOwnerOrHasManageStock: boolean;
}

export interface ResolveBatchHoldServiceInput {
  batchId: string;
  storeId: string;
  isOwnerOrAdmin: boolean;
  creditedQuantity?: number | null;
  /** Who resolved it — recorded on the stock movement (A10). */
  resolvedByUserId?: string | null;
}

export interface EnableExpiryTrackingServiceInput {
  productId: string;
  storeId: string;
}

// ─── Expiry activation with initial lots ─────────────────────────────────────

/** One initial lot the person loaded for a variant × branch gap. `expiryDate` is a calendar day, YYYY-MM-DD. */
export interface InitialLotInput {
  variantId: string;
  branchId: string;
  quantity: number;
  expiryDate: string;
  batchCode?: string | null;
}

/** What the person saw for one variant × branch: the server compares it with what it reads under lock. */
export interface ExpectedGap {
  variantId: string;
  branchId: string;
  stock: number;
  lots: number;
}

/** Why a gap can't be declared as initial lots (the way out is "Ajustar stock" on the variant). */
export type BlockingGapCause =
  | 'STOCK_NOT_POSITIVE'
  | 'LOTS_EXCEED_STOCK'
  | 'BRANCH_CLOSED'
  | 'VARIANT_ARCHIVED'
  | 'INVENTORY_NOT_TRACKED';

export type InitialLotsError =
  | { code: 'NO_GAPS' }
  | { code: 'GAP_NOT_DECLARABLE'; variantId: string; branchId: string }
  | { code: 'MISSING_LOTS'; variantId: string; branchId: string }
  | { code: 'UNEXPECTED_LOT'; variantId: string; branchId: string }
  | { code: 'SUM_MISMATCH'; variantId: string; branchId: string; expected: number; received: number }
  | { code: 'TOO_MANY_LOTS'; variantId: string; branchId: string; max: number }
  | { code: 'INVALID_QUANTITY' | 'INVALID_DATE' | 'DATE_IN_PAST'; variantId: string; branchId: string };

export type ValidateInitialLotsResult = { ok: true } | { ok: false; error: InitialLotsError };

/** State of the variant of a gap, as `computeBlockingCause` needs it. */
export interface GapVariantState {
  deletedAt: Date | null;
  trackInventory: boolean;
}

/** State of the branch of a gap, as `computeBlockingCause` needs it. */
export interface GapBranchState {
  isOpen: boolean;
}

export interface BlockingGapRow extends StockLotGapRow {
  cause: BlockingGapCause;
}

/** Open orders that hold units of the product, with no client data or amounts. */
export interface OpenOrdersSummary {
  count: number;
  reservedUnits: number;
  /** Up to 5, newest first. */
  orders: { saleNumber: number; paymentStatus: OrderPaymentStatus }[];
}

export interface ExpiryActivationPreview {
  alreadyTracking: boolean;
  /** Declarable gaps only. */
  gaps: StockLotGapRow[];
  blockingGaps: BlockingGapRow[];
  tooManyGaps: boolean;
  /** null when there are no declarable gaps or the person can't declare lots. */
  openOrders: OpenOrdersSummary | null;
  canActivateDirect: boolean;
  canDeclareLots: boolean;
  /** Today in Argentina, YYYY-MM-DD: the `min` of the date field. */
  today: string;
}

/** The product of a store with its variants, as the activation preview reads it (getProductForExpiryPreviewData). */
export interface ProductForExpiryPreview {
  deletedAt: Date | null;
  tracksExpiry: boolean;
  /** Every variant, archived ones included: a gap can sit on an archived variant. */
  variants: (GapRowVariant & { deletedAt: Date | null; trackInventory: boolean })[];
}

export interface GetExpiryActivationPreviewServiceInput {
  storeId: string;
  productId: string;
  canActivateDirect: boolean;
  canDeclareLots: boolean;
  /** Read the open-orders summary (the action sends `canDeclareLots`). */
  includeOrders: boolean;
}

export interface ActivateExpiryWithLotsServiceInput {
  storeId: string;
  productId: string;
  expectedGaps: ExpectedGap[];
  lots: InitialLotInput[];
  createdByUserId: string;
}

// ─── Expiry activation wizard (UI) ───────────────────────────────────────────

/** One lot row of a gap card while the person is filling it in. `id` only keys the React list. */
export interface ExpiryActivationLotDraft {
  id: string;
  /** null while the field is empty. */
  quantity: number | null;
  /** YYYY-MM-DD, '' until picked. */
  expiryDate: string;
  batchCode: string;
  /** True while the code is the automatic LOT-YYYY-MM-DD (it follows the date until the person edits it). */
  codeIsAuto: boolean;
}

/** The lot drafts of every gap, by `variantBranchKey(variantId, branchId)`. */
export type ExpiryActivationDrafts = Record<string, ExpiryActivationLotDraft[]>;

export type ExpiryActivationStep = 'orders' | 'lots';

export interface ExpiryActivationWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subdomain: string;
  productId: string;
  preview: ExpiryActivationPreview;
  /** Runs after the activation went through (the wizard already toasted, closed and refreshed the route). */
  onActivated?: () => void;
}

export type UseExpiryActivationFormParams = ExpiryActivationWizardProps;

export interface UseExpiryActivationFormResult {
  /** The preview the cards are built from (reloaded when the stock changed under the person). */
  preview: ExpiryActivationPreview;
  /** Only the notices: blocking gaps or too many gaps, no orders step and no cards. */
  isNoticeMode: boolean;
  step: ExpiryActivationStep;
  hasOrdersStep: boolean;
  gapStates: ExpiryActivationGapState[];
  /** Total lots across the cards. */
  lotCount: number;
  canSplit: (gapKey: string) => boolean;
  gapChanged: boolean;
  sameDate: string;
  setSameDate: (value: string) => void;
  /** Copies `sameDate` to the lots that have no date yet. */
  applySameDate: () => void;
  canApplySameDate: boolean;
  changeQuantity: (gapKey: string, lotId: string, quantity: number | null) => void;
  changeDate: (gapKey: string, lotId: string, expiryDate: string) => void;
  changeCode: (gapKey: string, lotId: string, batchCode: string) => void;
  splitLot: (gapKey: string) => void;
  removeLot: (gapKey: string, lotId: string) => void;
  goToLots: () => void;
  goToOrders: () => void;
  /** True when the person typed something that closing would lose. */
  hasData: boolean;
  canConfirm: boolean;
  isPending: boolean;
  confirm: () => void;
  discardOpen: boolean;
  /** The dialog's own onOpenChange: asks before closing with data. */
  requestOpenChange: (open: boolean) => void;
  setDiscardOpen: (open: boolean) => void;
  discard: () => void;
}

/** State of one gap card, derived from its drafts. */
export interface ExpiryActivationGapState {
  gap: StockLotGapRow;
  /** Units the lots of this card have to add up to (computeDeclarableAmount). */
  expected: number;
  assigned: number;
  lots: ExpiryActivationLotDraft[];
  /** The lots of this card are valid on their own (validateInitialLots on this gap alone). */
  isComplete: boolean;
}

export interface ExpiryActivationBlockedStepProps {
  blockingGaps: BlockingGapRow[];
  tooManyGaps: boolean;
}

export interface ExpiryActivationOrdersStepProps {
  openOrders: OpenOrdersSummary;
}

export interface ExpiryActivationGapCardProps {
  state: ExpiryActivationGapState;
  today: string;
  disabled: boolean;
  canSplit: boolean;
  onChangeQuantity: (lotId: string, quantity: number | null) => void;
  onChangeDate: (lotId: string, expiryDate: string) => void;
  onChangeCode: (lotId: string, batchCode: string) => void;
  onSplit: () => void;
  onRemove: (lotId: string) => void;
}

/** The permission the direct activation of an entry point needs (the toggle asks for products, the Vencimientos row for stock). */
export type ExpiryActivationDirectPermission = 'can_update_products' | 'can_manage_stock';

export interface UseExpiryActivationParams {
  subdomain: string;
  productId: string;
  /** Turns tracking on when there is no stock without lots (each entry point has its own action). */
  activateDirect: () => Promise<{ hasError: boolean; message: string; messageValues?: MessageValues }>;
  directPermission: ExpiryActivationDirectPermission;
  /** Runs once tracking is on (the direct activation or the wizard went through). */
  onActivated?: () => void;
}

export interface UseExpiryActivationResult {
  /** Asks for a fresh preview and then activates directly, opens the wizard or explains why not. */
  start: () => void;
  isPending: boolean;
  /** The wizard element to render next to the entry point (null until there is a preview to show). */
  wizard: ReactNode;
}

export interface DisableExpiryTrackingServiceInput {
  productId: string;
  storeId: string;
}

export interface UpdateExpiryAlertDaysServiceInput {
  productId: string;
  storeId: string;
  /** null clears the override (falls back to the default threshold). */
  days: number | null;
}

export interface UpdateProductExpiryAlertDaysDataInput {
  productId: string;
  storeId: string;
  days: number | null;
}

// ─── Utility Param Types ──────────────────────────────────────────────────────

export interface DeductBatchInventoryFifoParams {
  variantId: string;
  branchId: string;
  quantityToDeduct: number;
  /**
   * The OrderItem this deduction is fulfilling. When null (legacy reservation
   * rows without a linked item), lots are still deducted — only the
   * BatchConsumption row is skipped, so that quantity can't be restocked to its lot.
   */
  orderItemId: string | null;
  /** Good (not expired) units this sale may take — the rest cover other orders' reservations. */
  goodCap?: number;
  /** Units of stock without a lot at this variant × branch, taken before expired lots (M9). */
  untracked?: number;
  tx: PrismaTransactionClient;
}

export interface DeductBatchInventoryFifoResult {
  /** Units taken from stock without a lot (after the good lots, before expired ones — M9). */
  fromUntracked: number;
  /** Units taken from expired lots (only after the good ones ran out). */
  fromExpired: number;
  /** Units the lots couldn't cover (data already out of sync) — stock was still deducted. */
  missing: number;
}

export interface RestockBatchInventoryParams {
  orderItemId: string;
  quantity: number;
  /** Only refill lots currently at this branch (the branch the stock goes back to). */
  branchId?: string;
  tx: PrismaTransactionClient;
}

/** What compareBatchesForConsumption orders lots by: expiry → receivedAt → createdAt → id. */
export interface BatchConsumptionOrderKey {
  id: string;
  expiryDate: Date;
  receivedAt: Date;
  createdAt: Date;
}

export interface BatchForDeduction extends BatchConsumptionOrderKey {
  quantity: number;
  holdStatus: string | null;
}

export interface PlanBatchDeductionInput {
  batches: BatchForDeduction[];
  quantity: number;
  goodCap?: number;
  /** Units of stock without a lot, taken after the good lots and before expired ones (M9). */
  untracked?: number;
  today?: Date;
}

export interface BatchDeductionAllocation {
  batchId: string;
  quantity: number;
  expired: boolean;
}

export interface BatchDeductionPlan {
  allocations: BatchDeductionAllocation[];
  fromUntracked: number;
  fromExpired: number;
  missing: number;
}

export interface PlanBatchRestockInput {
  /** Net units each lot gave to the order item (consumed − already restocked). */
  consumed: Array<{ batchId: string; quantity: number; expiryDate: Date; receivedAt: Date; createdAt: Date }>;
  quantity: number;
}

export interface BatchRestockPlan {
  allocations: Array<{ batchId: string; quantity: number }>;
  /** Units with no lot to go back to (sold before lots were tracked per item). */
  unassigned: number;
}

export interface SellableStockInput {
  stock: number;
  reserved: number;
  /** Units in lots on hold (PENDING_CREDIT). */
  held: number;
  /** Units in expired lots (not on hold). */
  expired: number;
}

export interface SellableStock {
  /** Sellable without asking — the storefront and reservations only use this. */
  available: number;
  /** Extra expired units the POS may sell with the cashier's confirmation. */
  expired: number;
}

// ─── Products / Expiry Page Types ────────────────────────────────────────────

/** Per-batch sub-row in the tracked products table — superset of ProductBatchRow for BatchRowActions */
export type TrackedBatchSubRow = Omit<ProductBatchRow, 'variant'> & {
  /** Denormalised for display (same as batch.branch.name) */
  branchName: string;
  /** Variant with attribute values attached, for the natural variant name + link in the expiry table. */
  variant: (NonNullable<ProductBatchRow['variant']> & {
    attributeValues: { value: string; attribute: { name: string } }[];
  }) | null;
};

/** One row per product in the tracked products section */
export interface TrackedProductRow {
  id: string;
  name: string;
  /** Not ACTIVE = not sold at the POS or in the store; its lots still show, with a tag. */
  status: ProductStatus;
  variants: ProductExpiryVariantOption[];
  activeBatchCount: number;
  worstStatus: ExpiryStatus;
  batches: TrackedBatchSubRow[];
  expiryAlertDaysOverride: number | null;
  /** Variant × branch where stock and lots don't match (bloque 2). */
  stockGaps: StockLotGapRow[];
}

/** A stock ↔ lots gap ready to show: `variantLabel` is null for a product with one variant. */
export interface StockLotGapRow extends StockLotGap {
  variantLabel: string | null;
}

/** The variants of a product, as the label of a gap row needs them (buildStockLotGapRows). */
export interface GapRowVariant {
  id: string;
  sku: string;
  attributeValues: { attributeValue: { value: string; attribute: { name: string } } }[];
}

export interface StockLotGapsPanelProps {
  gaps: StockLotGapRow[];
  subdomain: string;
  canManageStock: boolean;
}

export interface StockLotGapDialogProps {
  gap: StockLotGapRow;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** One row per product in the untracked products panel */
export interface UntrackedProductRow {
  id: string;
  name: string;
  status: ProductStatus;
}

export interface ExpiryStatusBadgeProps {
  status: ExpiryStatus;
}

export interface TrackedProductCardRowProps {
  product: TrackedProductRow;
  subdomain: string;
  isOwnerOrAdmin: boolean;
  canManageStock: boolean;
  onAddBatch: (product: TrackedProductRow) => void;
}

export interface BatchSubRowProps {
  batch: TrackedBatchSubRow;
  storeId: string;
  subdomain: string;
  isOwnerOrAdmin: boolean;
}

export interface AlertDaysEditorProps {
  productId: string;
  subdomain: string;
  currentDays: number | null;
}

/** Sort orders of the tracked list of the batches page (`?sort=`), one of EXPIRY_TRACKED_SORTS. */
export type ExpiryTrackedSort = 'name-asc' | 'name-desc' | 'expiry-asc';

/** Filters of the tracked list of the batches page, applied on the server by filterTrackedProducts. */
export interface TrackedProductFilters {
  search?: string;
  /** '' = every status. */
  status?: ExpiryStatus | '';
  /** '' = every branch. */
  branchId?: string;
  sort?: ExpiryTrackedSort;
}

export interface ExpiryTrackedSectionProps {
  /** The current page, already filtered and sorted on the server. */
  products: TrackedProductRow[];
  /** Products that match the filters (all pages), for the footer. */
  total: number;
  page: number;
  pageSize: number;
  /** A search or a filter is on (the empty state says nothing matched instead of "no products"). */
  isFiltered: boolean;
  storeId: string;
  subdomain: string;
  isOwnerOrAdmin: boolean;
  /** Can fix stock ↔ lots gaps (can_manage_stock or owner). */
  canManageStock: boolean;
}

/** Which list the batches page shows (EXPIRY_LIST_VIEWS). */
export type ExpiryListView = 'tracked' | 'untracked';

export interface ExpiryListSwitcherProps {
  /** The current page of the tracked list, filtered and sorted on the server. */
  trackedProducts: TrackedProductRow[];
  /** Tracked products that match the filters (all pages). */
  trackedTotal: number;
  /** Effective page of the tracked list. */
  trackedPage: number;
  pageSize: number;
  /** Every tracked product of the store (the count on the toggle). */
  trackedCount: number;
  /** Branches of the active lots, for the branch filter (shown with more than one). */
  branches: { id: string; name: string }[];
  /** The banners (expired lots, lots about to expire, pending reports), above the toolbar. */
  banner?: ReactNode;
  storeId: string;
  subdomain: string;
  isOwnerOrAdmin: boolean;
  /** Can fix stock ↔ lots gaps (can_manage_stock or owner). */
  canManageStock: boolean;
  /** Reports waiting for approval, shown on the "Reportes" button. */
  pendingCount: number;
  /** Products of the store without expiry tracking (the count on the toggle). */
  untrackedCount: number;
  /** The untracked list, rendered by the page on the server (only while that view is on). */
  untrackedList: ReactNode;
}

export interface ExpiryUntrackedPanelProps {
  count: number;
  children: ReactNode;
}

export interface ExpiryUntrackedFetcherProps {
  subdomain: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface ExpiryUntrackedRowProps {
  product: UntrackedProductRow;
  subdomain: string;
}
