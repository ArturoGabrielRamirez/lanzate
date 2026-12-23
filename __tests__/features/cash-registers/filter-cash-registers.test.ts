/**
 * filterCashRegisters — the cash-registers list filters on the client
 *
 * The screen already has every active register, so search, branch, status,
 * pending supplier payments and order are applied here. Covers each filter
 * alone, the accent- and case-insensitive search over register, branch and
 * cashier names, and the "open the longest" order (registers in use first,
 * oldest shift on top, the rest in their incoming order).
 */

import { describe, expect, it } from 'bun:test';

import type { CashRegisterListFilters, CashRegisterScreenRow } from '@/features/cash-registers/types/cash-registers.types';
import { filterCashRegisters } from '@/features/cash-registers/utils/filter-cash-registers';

function register(overrides: Partial<CashRegisterScreenRow>): CashRegisterScreenRow {
  return {
    id: 'r',
    name: 'Caja',
    branchId: 'b1',
    branchName: 'Centro',
    status: 'FREE',
    lastClosedCash: 0,
    openShift: null,
    pendingSupplierPayments: [],
    lastShiftOpenedAt: null,
    cashierName: null,
    ...overrides,
  };
}

const NONE: CashRegisterListFilters = { search: '', branchId: '', status: '', pending: '', sort: 'created' };

const REGISTERS = [
  register({ id: 'r1', name: 'Caja principal' }),
  register({
    id: 'r2',
    name: 'Mostrador',
    branchId: 'b2',
    branchName: 'Córdoba',
    status: 'IN_USE',
    cashierName: 'Ana',
    openShift: { id: 's2', openedByUserId: 'u1', openedAt: new Date('2026-11-20T12:00:00Z') },
  }),
  register({
    id: 'r3',
    name: 'Barra',
    status: 'IN_USE',
    cashierName: 'Beto',
    openShift: { id: 's3', openedByUserId: 'u2', openedAt: new Date('2026-11-19T12:00:00Z') },
    pendingSupplierPayments: [{ id: 'p1' } as CashRegisterScreenRow['pendingSupplierPayments'][number]],
  }),
  register({ id: 'r4', name: 'Auxiliar', status: 'PLAN_BLOCKED' }),
];

const ids = (rows: CashRegisterScreenRow[]) => rows.map((row) => row.id);

describe('filterCashRegisters', () => {
  it('without filters keeps everything in the incoming order', () => {
    expect(ids(filterCashRegisters(REGISTERS, NONE))).toEqual(['r1', 'r2', 'r3', 'r4']);
  });

  it('searches register, branch and cashier names, ignoring case and accents', () => {
    expect(ids(filterCashRegisters(REGISTERS, { ...NONE, search: 'CORDOBA' }))).toEqual(['r2']);
    expect(ids(filterCashRegisters(REGISTERS, { ...NONE, search: 'beto' }))).toEqual(['r3']);
    expect(ids(filterCashRegisters(REGISTERS, { ...NONE, search: '  barra ' }))).toEqual(['r3']);
  });

  it('filters by branch, status and pending supplier payments', () => {
    expect(ids(filterCashRegisters(REGISTERS, { ...NONE, branchId: 'b2' }))).toEqual(['r2']);
    expect(ids(filterCashRegisters(REGISTERS, { ...NONE, status: 'IN_USE' }))).toEqual(['r2', 'r3']);
    expect(ids(filterCashRegisters(REGISTERS, { ...NONE, pending: 'with-pending' }))).toEqual(['r3']);
  });

  it('sorts by name and by the shift open the longest', () => {
    expect(ids(filterCashRegisters(REGISTERS, { ...NONE, sort: 'name' }))).toEqual(['r4', 'r3', 'r1', 'r2']);
    expect(ids(filterCashRegisters(REGISTERS, { ...NONE, sort: 'open-longest' }))).toEqual(['r3', 'r2', 'r1', 'r4']);
  });

  it('does not change the array it gets', () => {
    const copy = [...REGISTERS];
    filterCashRegisters(REGISTERS, { ...NONE, sort: 'name' });
    expect(ids(REGISTERS)).toEqual(ids(copy));
  });
});
