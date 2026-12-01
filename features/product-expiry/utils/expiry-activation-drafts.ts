import type {
  ExpiryActivationDrafts,
  ExpiryActivationLotDraft,
  InitialLotInput,
  StockLotGapRow,
} from '@/features/product-expiry/types';
import { autoBatchCodeFromDate } from '@/features/product-expiry/utils/auto-batch-code';
import { computeDeclarableAmount } from '@/features/product-expiry/utils/validate-initial-lots';
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key';

/** Key of a gap in the drafts map. */
export function activationGapKey(gap: Pick<StockLotGapRow, 'variantId' | 'branchId'>): string {
  return variantBranchKey(gap.variantId, gap.branchId);
}

/** A lot row with the date and code it should have for `expiryDate` (the code follows the date while it is automatic). */
export function withLotDate(lot: ExpiryActivationLotDraft, expiryDate: string): ExpiryActivationLotDraft {
  return {
    ...lot,
    expiryDate,
    batchCode: lot.codeIsAuto ? autoBatchCodeFromDate(expiryDate) : lot.batchCode,
  };
}

/** A code typed by hand; typing nothing or the automatic code hands it back to the date. */
export function withLotCode(lot: ExpiryActivationLotDraft, batchCode: string): ExpiryActivationLotDraft {
  return {
    ...lot,
    batchCode,
    codeIsAuto: batchCode === '' || batchCode === autoBatchCodeFromDate(lot.expiryDate),
  };
}

let lotDraftCounter = 0;

/** A key for a new lot row (only the React list uses it). */
export function nextLotDraftId(): string {
  lotDraftCounter += 1;
  return `lot-draft-${lotDraftCounter}`;
}

export function createLotDraft(id: string, quantity: number | null): ExpiryActivationLotDraft {
  return { id, quantity, expiryDate: '', batchCode: '', codeIsAuto: true };
}

export function sumLotQuantities(lots: ExpiryActivationLotDraft[]): number {
  return lots.reduce((sum, lot) => sum + (lot.quantity ?? 0), 0);
}

/**
 * One card per gap with a single lot for everything that is missing. When the gaps were reloaded
 * (the stock changed while the person was filling them in), what they already typed is kept for the
 * gaps that still exist: the lots as they are if they still add up, otherwise one lot with the new
 * amount that keeps the first date and code.
 */
export function buildActivationDrafts(
  gaps: StockLotGapRow[],
  previous: ExpiryActivationDrafts | null,
  nextId: () => string,
): ExpiryActivationDrafts {
  const drafts: ExpiryActivationDrafts = {};
  for (const gap of gaps) {
    const key = activationGapKey(gap);
    const expected = computeDeclarableAmount(gap);
    const before = previous?.[key];
    if (before && before.length > 0) {
      if (sumLotQuantities(before) === expected) {
        drafts[key] = before;
      } else {
        drafts[key] = [{ ...before[0], quantity: expected }];
      }
    } else {
      drafts[key] = [createLotDraft(nextId(), expected)];
    }
  }
  return drafts;
}

/** The lots to send: every draft of every gap, with an empty quantity as 0 (validateInitialLots rejects it). */
export function draftsToInitialLots(gaps: StockLotGapRow[], drafts: ExpiryActivationDrafts): InitialLotInput[] {
  return gaps.flatMap((gap) =>
    (drafts[activationGapKey(gap)] ?? []).map((lot) => ({
      variantId: gap.variantId,
      branchId: gap.branchId,
      quantity: lot.quantity ?? 0,
      expiryDate: lot.expiryDate,
      batchCode: lot.batchCode.trim() || null,
    })),
  );
}

/** True when the person typed anything that closing the wizard would lose. */
export function draftsHaveData(gaps: StockLotGapRow[], drafts: ExpiryActivationDrafts): boolean {
  return gaps.some((gap) => {
    const lots = drafts[activationGapKey(gap)] ?? [];
    return (
      lots.length > 1 ||
      lots.some((lot) => lot.expiryDate !== '' || !lot.codeIsAuto || lot.quantity !== computeDeclarableAmount(gap))
    );
  });
}
