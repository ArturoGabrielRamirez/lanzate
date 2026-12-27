/**
 * getCashRegistersScreenData: filters, order and paging on the server
 *
 * Covers:
 * - with a query, `registers` is only the requested page and `total`, `page`, `pageSize` describe it
 * - the filter runs before the page is cut (`total` is the filtered count), and a page beyond the last returns the last
 * - the `pending` filter only applies to supervisors; the cashier's name is searchable
 * - without a query (the cash-shifts page) every row comes back, unpaginated
 *
 * The data modules and prisma are mocked: what is under test is the composition, not the queries.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import type {
  CashRegisterListFilters,
  CashRegisterSummaryRow,
  StoreCashSettingsRow,
} from '@/features/cash-registers/types/cash-registers.types';

const settings: StoreCashSettingsRow = { mode: 'OPTIONAL', closeTolerance: 0, blindClose: false, largeExpenseThreshold: null };

function row(index: number, overrides: Partial<CashRegisterSummaryRow> = {}): CashRegisterSummaryRow {
  return {
    id: `register-${index}`,
    name: `Caja ${String(index).padStart(2, '0')}`,
    branchId: 'branch-1',
    branchName: 'Centro',
    status: 'FREE',
    lastClosedCash: 0,
    openShift: null,
    pendingSupplierPayments: [],
    lastShiftOpenedAt: null,
    ...overrides,
  };
}

let rows: CashRegisterSummaryRow[] = [];

mock.module('@/features/cash-registers/data/get-store-cash-settings.data', () => ({ getStoreCashSettingsData: async () => settings }));
mock.module('@/features/cash-registers/data/ensure-main-cash-register.data', () => ({ ensureMainCashRegisterData: async () => {} }));
mock.module('@/features/cash-registers/data/list-store-cash-registers.data', () => ({ listStoreCashRegistersData: async () => rows }));
mock.module('@/lib/prisma', () => ({
  prisma: {
    branch: { findMany: async () => [{ id: 'branch-1', name: 'Centro', isMain: true }] },
    user: { findMany: async () => [{ id: 'user-1', displayName: 'Ana', username: 'ana', isAnonymized: false }] },
  },
}));

const { getCashRegistersScreenData } = await import('@/features/cash-registers/data/get-cash-registers-screen.data');

const NO_FILTERS: CashRegisterListFilters = { search: '', branchId: '', status: '', pending: '', sort: 'created' };
const query = (overrides: Partial<CashRegisterListFilters & { page: number; pageSize: number }> = {}) => ({
  ...NO_FILTERS,
  page: 1,
  pageSize: 10,
  ...overrides,
});

beforeEach(() => {
  rows = Array.from({ length: 12 }, (_, index) => row(index + 1));
});

afterEach(() => {
  rows = [];
});

describe('getCashRegistersScreenData with a query', () => {
  it('page 1 of 12 registers has 10 rows and a total of 12', async () => {
    const data = await getCashRegistersScreenData('store-1', true, query());
    expect(data.registers).toHaveLength(10);
    expect(data.total).toBe(12);
    expect(data.page).toBe(1);
    expect(data.pageSize).toBe(10);
    expect(data.registers[0].name).toBe('Caja 01');
  });

  it('page 2 has the remaining 2', async () => {
    const data = await getCashRegistersScreenData('store-1', true, query({ page: 2 }));
    expect(data.registers.map((register) => register.name)).toEqual(['Caja 11', 'Caja 12']);
    expect(data.total).toBe(12);
    expect(data.page).toBe(2);
  });

  it('a page beyond the last returns the last one', async () => {
    const data = await getCashRegistersScreenData('store-1', true, query({ page: 9 }));
    expect(data.page).toBe(2);
    expect(data.registers).toHaveLength(2);
  });

  it('filters before paginating: the total is the filtered count', async () => {
    rows = rows.map((register, index) => (index % 4 === 0 ? { ...register, status: 'PLAN_BLOCKED' as const } : register));
    const data = await getCashRegistersScreenData('store-1', true, query({ status: 'PLAN_BLOCKED' }));
    expect(data.total).toBe(3);
    expect(data.registers).toHaveLength(3);
    expect(data.registers.every((register) => register.status === 'PLAN_BLOCKED')).toBe(true);
  });

  it('sorts the whole list before cutting the page', async () => {
    rows = [...rows].reverse();
    const data = await getCashRegistersScreenData('store-1', true, query({ sort: 'name', page: 2 }));
    expect(data.registers.map((register) => register.name)).toEqual(['Caja 11', 'Caja 12']);
  });

  it('only a supervisor gets the pending supplier payments filter', async () => {
    const payment = { id: 'p1', supplierName: 'Prov', assignedAmount: 10, note: null, createdAt: new Date('2026-11-01T12:00:00Z') };
    rows = rows.map((register, index) => (index === 0 ? { ...register, pendingSupplierPayments: [payment] } : register));

    const supervisor = await getCashRegistersScreenData('store-1', true, query({ pending: 'with-pending' }));
    expect(supervisor.total).toBe(1);

    const other = await getCashRegistersScreenData('store-1', false, query({ pending: 'with-pending' }));
    expect(other.total).toBe(12);
  });

  it('searches by the cashier name', async () => {
    rows = rows.map((register, index) =>
      index === 2
        ? {
            ...register,
            status: 'IN_USE' as const,
            openShift: { id: 'shift-1', openedByUserId: 'user-1', openedAt: new Date('2026-11-28T12:00:00Z') },
          }
        : register,
    );
    const data = await getCashRegistersScreenData('store-1', true, query({ search: 'ana' }));
    expect(data.registers.map((register) => register.id)).toEqual(['register-3']);
    expect(data.registers[0].cashierName).toBe('Ana');
  });
});

describe('getCashRegistersScreenData without a query', () => {
  it('returns every row unpaginated', async () => {
    const data = await getCashRegistersScreenData('store-1', true);
    expect(data.registers).toHaveLength(12);
    expect(data.total).toBe(12);
    expect(data.page).toBe(1);
    expect(data.pageSize).toBe(12);
    expect(data.branches).toHaveLength(1);
  });
});
