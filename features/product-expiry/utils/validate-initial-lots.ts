import { EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP } from '@/features/product-expiry/constants/expiry-activation.constants';
import type {
  BlockingGapCause,
  GapBranchState,
  GapVariantState,
  InitialLotInput,
  StockLotGap,
  ValidateInitialLotsResult,
} from '@/features/product-expiry/types';

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar day written YYYY-MM-DD (rejects 2026-02-30). */
function isCalendarDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const gapKey = (variantId: string, branchId: string) => `${variantId}:${branchId}`;

/**
 * Units a gap asks to be declared as lots: stock minus the lots it already has (a product that
 * doesn't track expiry can hold loose lots). 0 when there is nothing to declare.
 */
export function computeDeclarableAmount(gap: Pick<StockLotGap, 'stock' | 'lots'>): number {
  if (gap.stock <= 0 || gap.lots > gap.stock) return 0;
  return gap.stock - gap.lots;
}

/**
 * Why a gap can't be declared as initial lots, or null when it can. One rule for the preview
 * (splits `blockingGaps`) and the server (step 7 of the activation, before validateInitialLots).
 */
export function computeBlockingCause(
  gap: Pick<StockLotGap, 'stock' | 'lots'>,
  variantState: GapVariantState,
  branchState: GapBranchState,
): BlockingGapCause | null {
  if (variantState.deletedAt) return 'VARIANT_ARCHIVED';
  if (!branchState.isOpen) return 'BRANCH_CLOSED';
  if (!variantState.trackInventory) return 'INVENTORY_NOT_TRACKED';
  if (gap.stock <= 0) return 'STOCK_NOT_POSITIVE';
  if (gap.lots > gap.stock) return 'LOTS_EXCEED_STOCK';
  return null;
}

/**
 * Checks the initial lots against the gaps: every gap gets at least one lot, they add up exactly
 * to what the gap asks for (stock − existing lots), no lot lands where there is no gap, quantities
 * are whole numbers ≥ 1 and dates are real days not before `today` (YYYY-MM-DD; same text
 * comparison as isBatchExpired), and no gap is split into more than EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP lots. Pure: it doesn't know variant or branch state (see computeBlockingCause).
 */
export function validateInitialLots(
  gaps: StockLotGap[],
  lots: InitialLotInput[],
  today: string,
): ValidateInitialLotsResult {
  if (gaps.length === 0) return { ok: false, error: { code: 'NO_GAPS' } };

  for (const gap of gaps) {
    if (computeDeclarableAmount(gap) <= 0) {
      return { ok: false, error: { code: 'GAP_NOT_DECLARABLE', variantId: gap.variantId, branchId: gap.branchId } };
    }
  }

  const gapKeys = new Set(gaps.map((gap) => gapKey(gap.variantId, gap.branchId)));
  for (const lot of lots) {
    const where = { variantId: lot.variantId, branchId: lot.branchId };
    if (!gapKeys.has(gapKey(lot.variantId, lot.branchId))) {
      return { ok: false, error: { code: 'UNEXPECTED_LOT', ...where } };
    }
    if (!Number.isInteger(lot.quantity) || lot.quantity < 1) {
      return { ok: false, error: { code: 'INVALID_QUANTITY', ...where } };
    }
    if (!isCalendarDay(lot.expiryDate)) {
      return { ok: false, error: { code: 'INVALID_DATE', ...where } };
    }
    if (lot.expiryDate < today) {
      return { ok: false, error: { code: 'DATE_IN_PAST', ...where } };
    }
  }

  for (const gap of gaps) {
    const own = lots.filter((lot) => lot.variantId === gap.variantId && lot.branchId === gap.branchId);
    if (own.length === 0) {
      return { ok: false, error: { code: 'MISSING_LOTS', variantId: gap.variantId, branchId: gap.branchId } };
    }
    if (own.length > EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP) {
      return {
        ok: false,
        error: {
          code: 'TOO_MANY_LOTS',
          variantId: gap.variantId,
          branchId: gap.branchId,
          max: EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP,
        },
      };
    }
    const expected = computeDeclarableAmount(gap);
    const received = own.reduce((sum, lot) => sum + lot.quantity, 0);
    if (received !== expected) {
      return {
        ok: false,
        error: { code: 'SUM_MISMATCH', variantId: gap.variantId, branchId: gap.branchId, expected, received },
      };
    }
  }

  return { ok: true };
}
