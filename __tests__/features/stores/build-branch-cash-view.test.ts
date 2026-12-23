/**
 * buildBranchCashView
 *
 * The cash card of the branch detail: whether the store works with cash registers, how many this
 * branch has, and its last shifts ("sin turnos" when there are none).
 */

import { describe, expect, it } from 'bun:test';

import type { BranchCashShiftRow, BranchCashSummary } from '@/features/stores/types/branch-detail.types';
import { buildBranchCashView } from '@/features/stores/utils/build-branch-cash-view';

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

const shift = (overrides: Partial<BranchCashShiftRow> = {}): BranchCashShiftRow => ({
  id: 's1',
  status: 'CLOSED',
  openedAt: new Date(2026, 10, 25, 10, 0),
  closedAt: new Date(2026, 10, 25, 18, 0),
  registerName: 'Caja principal',
  cashierName: 'Ana',
  ...overrides,
});

const summary = (overrides: Partial<BranchCashSummary> = {}): BranchCashSummary => ({
  mode: 'OPTIONAL',
  registerCount: 2,
  shifts: [shift()],
  ...overrides,
});

describe('buildBranchCashView: state', () => {
  it('shows the mode of the store and how many registers the branch has', () => {
    const view = buildBranchCashView(summary(), true, t);
    expect(view.stateRows.map((r) => [r.key, r.value])).toEqual([
      ['mode', 'detail.cash.mode.OPTIONAL'],
      ['registers', 'detail.cash.registerCount:{"count":2}'],
    ]);
    expect(view.stateRows.some((r) => r.muted)).toBe(false);
  });

  it('greys the mode when the store has registers turned off', () => {
    const view = buildBranchCashView(summary({ mode: 'DISABLED' }), true, t);
    expect(view.stateRows[0]).toMatchObject({ value: 'detail.cash.mode.DISABLED', muted: true });
  });

  it('says "no registers", greyed, when the branch has none', () => {
    const view = buildBranchCashView(summary({ registerCount: 0 }), true, t);
    expect(view.stateRows[1]).toMatchObject({ value: 'detail.cash.noRegisters', muted: true });
  });
});

describe('buildBranchCashView: shifts', () => {
  it('lists the shifts with the register and the cashier, and when it opened or closed', () => {
    const view = buildBranchCashView(
      summary({
        shifts: [
          shift({ id: 'a', status: 'OPEN', closedAt: null }),
          shift({ id: 'b', status: 'CLOSED' }),
        ],
      }),
      true,
      t,
    );
    expect(view.shiftRows.map((r) => r.key)).toEqual(['a', 'b']);
    expect(view.shiftRows[0].label).toBe('Caja principal · Ana');
    expect(view.shiftRows[0].value).toContain('detail.cash.shiftOpen');
    expect(view.shiftRows[1].value).toContain('detail.cash.shiftClosed');
  });

  it('a shift without a known cashier shows only the register', () => {
    const view = buildBranchCashView(summary({ shifts: [shift({ cashierName: null })] }), true, t);
    expect(view.shiftRows[0].label).toBe('Caja principal');
  });

  it('marks an offline conflict shift', () => {
    const view = buildBranchCashView(summary({ shifts: [shift({ status: 'CONFLICT' })] }), true, t);
    expect(view.shiftRows[0].value).toBe('detail.cash.shiftConflict');
  });

  it('says "no shifts", greyed, when there are none', () => {
    const view = buildBranchCashView(summary({ shifts: [] }), true, t);
    expect(view.shiftRows).toEqual([
      { key: 'none', label: 'detail.cash.shiftsTitle', value: 'detail.cash.noShifts', muted: true },
    ]);
  });

  it('shows no shifts at all to whoever cannot see them', () => {
    expect(buildBranchCashView(summary(), false, t).shiftRows).toEqual([]);
  });
});
