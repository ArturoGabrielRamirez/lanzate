/**
 * buildCashShiftSummary / buildCashShiftCloseTiles
 *
 * The summary card at the top of the cash shift detail (register, branch, state, who and when, and
 * the cash figures) and the three tiles of its closing card (orange, amber and red by meaning).
 */

import { describe, expect, it } from 'bun:test';

import { CASH_SHIFT_SUMMARY_MESSAGES } from '@/features/cash-registers/constants/cash-shift-summary.constants';
import type { CashShiftDetail } from '@/features/cash-registers/types/cash-registers.types';
import { buildCashShiftCloseTiles } from '@/features/cash-registers/utils/build-cash-shift-close-tiles';
import { buildCashShiftSummary } from '@/features/cash-registers/utils/build-cash-shift-summary';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import type { DetailMetaItem } from '@/features/global/types/detail-summary-card.types';

const t = (key: string) => key;

const openedAt = new Date('2026-11-25T13:00:00Z');
const closedAt = new Date('2026-11-25T21:00:00Z');

function makeShift(overrides: Partial<CashShiftDetail> = {}): CashShiftDetail {
  return {
    shiftId: 's1',
    status: 'CLOSED',
    registerName: 'Caja principal',
    branchName: 'Sucursal Lo de Mauri',
    openedByUserId: 'u1',
    cashierName: 'Ana',
    openedAt,
    openingExpectedCash: 1000,
    openingCountedCash: 1000,
    openingDifferenceReason: null,
    closedAt,
    closedByUserId: 'u1',
    closedByName: 'Ana',
    closeKind: 'COUNTED',
    closingExpectedCash: 5000,
    closingCountedCash: 5000,
    closingDifferenceReason: null,
    closingWithdrawal: null,
    leftInRegister: null,
    revealedCountedCash: null,
    methodTotals: [],
    movements: [],
    betweenShiftMovements: [],
    adjustments: [],
    corrections: [],
    payments: [],
    difference: { closingDifference: 0, adjustmentsTotal: 0, explainedDifference: 0, effectiveCountedCash: 5000 },
    ...overrides,
  } as CashShiftDetail;
}

const visibleMeta = (meta: unknown[] | undefined) =>
  (meta ?? []).filter((m): m is DetailMetaItem => Boolean(m) && !(m as DetailMetaItem).hidden);

describe('buildCashShiftSummary: header', () => {
  it('has the strip, the register as the title and the branch as the subtitle', () => {
    const summary = buildCashShiftSummary(makeShift(), t);
    expect(summary.tag).toBe(CASH_SHIFT_SUMMARY_MESSAGES.TAG);
    expect(summary.rev).toBe(formatShiftOpenedAt(openedAt));
    expect(summary.title).toBe('Caja principal');
    expect(summary.subtitle).toBe('Sucursal Lo de Mauri');
  });

  it('shows the state as a badge: open (info), closed (muted), conflict (warning)', () => {
    const badge = (status: CashShiftDetail['status']) => buildCashShiftSummary(makeShift({ status }), t).badges?.[0];
    expect(badge('OPEN')).toEqual({ label: 'store.cashRegisters.shiftDetail.status.OPEN', variant: 'info' });
    expect(badge('CLOSED')).toEqual({ label: 'store.cashRegisters.shiftDetail.status.CLOSED', variant: 'muted' });
    expect(badge('CONFLICT')).toEqual({ label: 'store.cashRegisters.shiftDetail.status.CONFLICT', variant: 'warning' });
  });

  it('adds "with difference" only when the explained difference is not 0', () => {
    expect(buildCashShiftSummary(makeShift(), t).badges).toHaveLength(1);
    const off = makeShift({
      difference: { closingDifference: -50, adjustmentsTotal: 0, explainedDifference: -50, effectiveCountedCash: 4950 },
    });
    expect(buildCashShiftSummary(off, t).badges?.at(-1)).toEqual({
      label: CASH_SHIFT_SUMMARY_MESSAGES.WITH_DIFFERENCE,
      variant: 'warning',
    });
  });

  it('a shift closed without a count has no difference badge', () => {
    const none = makeShift({
      difference: { closingDifference: null, adjustmentsTotal: 0, explainedDifference: null, effectiveCountedCash: null },
    });
    expect(buildCashShiftSummary(none, t).badges).toHaveLength(1);
  });
});

describe('buildCashShiftSummary: who and when', () => {
  it('shows the cashier, the opening and the close', () => {
    const meta = visibleMeta(buildCashShiftSummary(makeShift(), t).meta);
    expect(meta.map((m) => m.value)).toEqual(['Ana', formatShiftOpenedAt(openedAt), formatShiftOpenedAt(closedAt)]);
  });

  it('greys an unknown cashier', () => {
    const [cashier] = visibleMeta(buildCashShiftSummary(makeShift({ cashierName: null }), t).meta);
    expect(cashier.value).toBe(CASH_SHIFT_SUMMARY_MESSAGES.UNKNOWN_PERSON);
    expect(cashier.muted).toBe(true);
  });

  it('an open shift has no close row', () => {
    const open = makeShift({ status: 'OPEN', closedAt: null, closedByUserId: null });
    expect(visibleMeta(buildCashShiftSummary(open, t).meta)).toHaveLength(2);
  });

  it('says who closed it only when it was someone else', () => {
    const other = visibleMeta(buildCashShiftSummary(makeShift({ closedByUserId: 'u2', closedByName: 'Beto' }), t).meta);
    expect(other.map((m) => m.value)).toContain('Beto');
    const same = visibleMeta(buildCashShiftSummary(makeShift(), t).meta);
    expect(same.map((m) => m.value)).not.toContain('Beto');
  });
});

describe('buildCashShiftSummary: figures', () => {
  it('a closed shift shows expected, counted and the explained difference', () => {
    const figures = buildCashShiftSummary(makeShift(), t).figures ?? [];
    expect(figures.map((f) => f.label)).toEqual([
      CASH_SHIFT_SUMMARY_MESSAGES.EXPECTED_CASH,
      CASH_SHIFT_SUMMARY_MESSAGES.COUNTED_CASH,
      CASH_SHIFT_SUMMARY_MESSAGES.EXPLAINED_DIFFERENCE,
    ]);
  });

  it('shows "not counted" when the shift closed without a count', () => {
    const none = makeShift({
      closingCountedCash: null,
      difference: { closingDifference: null, adjustmentsTotal: 0, explainedDifference: null, effectiveCountedCash: null },
    });
    const figures = buildCashShiftSummary(none, t).figures ?? [];
    expect(figures[1].value).toBe(CASH_SHIFT_SUMMARY_MESSAGES.NOT_COUNTED);
    expect(figures[2].value).toBe(CASH_SHIFT_SUMMARY_MESSAGES.NOT_COUNTED);
  });

  it('counted uses the corrected count and says so in the caption', () => {
    const corrected = makeShift({
      corrections: [
        { id: 'c1', previousCountedCash: 5000, correctedCountedCash: 4900, reason: 'x', correctedByName: null, createdAt: closedAt },
      ],
      difference: { closingDifference: 0, adjustmentsTotal: 0, explainedDifference: -100, effectiveCountedCash: 4900 },
    });
    const counted = (buildCashShiftSummary(corrected, t).figures ?? [])[1];
    expect(counted.caption).toBe(CASH_SHIFT_SUMMARY_MESSAGES.CORRECTED_COUNT);
    expect(String(counted.value)).toContain('4.900');
  });

  it('an open shift shows only what was counted when it opened', () => {
    const open = makeShift({ status: 'OPEN', closedAt: null, closedByUserId: null });
    const figures = buildCashShiftSummary(open, t).figures ?? [];
    expect(figures.map((f) => f.label)).toEqual([CASH_SHIFT_SUMMARY_MESSAGES.OPENING_COUNTED]);
  });
});

describe('buildCashShiftCloseTiles', () => {
  const tiles = (difference: CashShiftDetail['difference']) => buildCashShiftCloseTiles(makeShift({ difference }), t);

  it('has the closing difference, the later adjustments and the explained difference, in that order', () => {
    const labels = tiles({ closingDifference: 0, adjustmentsTotal: 0, explainedDifference: 0, effectiveCountedCash: 0 }).map(
      (tile) => tile.label,
    );
    expect(labels).toEqual([
      CASH_SHIFT_SUMMARY_MESSAGES.CLOSING_DIFFERENCE,
      CASH_SHIFT_SUMMARY_MESSAGES.ADJUSTMENTS_TOTAL,
      CASH_SHIFT_SUMMARY_MESSAGES.EXPLAINED_DIFFERENCE,
    ]);
  });

  it('everything is right: plain closing difference, muted adjustments and an orange explained difference', () => {
    const [closing, adjustments, explained] = tiles({
      closingDifference: 0,
      adjustmentsTotal: 0,
      explainedDifference: 0,
      effectiveCountedCash: 0,
    });
    expect(closing.tone).toBeUndefined();
    expect([adjustments.tone, adjustments.dimmed]).toEqual([undefined, true]);
    expect(explained.tone).toBe('primary');
  });

  it('a difference at the close is amber, later adjustments orange and a difference left unexplained red', () => {
    const [closing, adjustments, explained] = tiles({
      closingDifference: -50,
      adjustmentsTotal: 20,
      explainedDifference: -30,
      effectiveCountedCash: 4950,
    });
    expect(closing.tone).toBe('warning');
    expect(adjustments.tone).toBe('primary');
    expect(explained.tone).toBe('destructive');
  });

  it('without a count the tiles say so and have no tone', () => {
    const [closing, , explained] = tiles({
      closingDifference: null,
      adjustmentsTotal: 0,
      explainedDifference: null,
      effectiveCountedCash: null,
    });
    expect(closing.value).toBe(CASH_SHIFT_SUMMARY_MESSAGES.NOT_COUNTED);
    expect(explained.value).toBe(CASH_SHIFT_SUMMARY_MESSAGES.NOT_COUNTED);
    expect(closing.tone).toBeUndefined();
    expect(explained.tone).toBeUndefined();
  });
});
