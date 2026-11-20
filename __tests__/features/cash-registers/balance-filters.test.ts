/**
 * Balance filters and report service (cash registers stage 17, spec §4.14)
 *
 * - `balanceFiltersSchema` (what the page casts the URL with): never rejects;
 *   a missing, empty, malformed or impossible day (`2026-02-31`, a year
 *   before 100) becomes null (fix of review 1, finding 2); a repeated key
 *   takes the first value; ids are trimmed, empty means "all"; unknown keys
 *   are dropped.
 * - `resolveBalanceFilters`: the last 7 Argentine days by default (today's
 *   Argentine day, not UTC's); one day alone is that day; reversed days are
 *   swapped; more than 366 days keeps `to` and moves `from` (`rangeCapped`),
 *   exactly 366 is not capped; the swap happens before the cap.
 * - `getBalanceReportService` (data functions mocked): the days become the
 *   first and last Argentine instant; every data function gets the same
 *   query; `hasCashScope` with a register or cashier filter; `isEmpty` only
 *   when nothing at all came; both result variants are built.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import type {
  BalanceDataQuery,
  BalanceFilters,
  BalanceSalesAndCosts,
} from '@/features/cash-registers/types/cash-registers.types';

const ZERO_SALES: BalanceSalesAndCosts = {
  salesGross: 0,
  salesTax: 0,
  refundsGross: 0,
  refundsTax: 0,
  soldCost: 0,
  restockedCost: 0,
  hasEstimatedCosts: false,
};

const queries: Record<string, BalanceDataQuery[]> = {};
const rows: Record<string, unknown> = {};
function dataMock(name: string, fallback: unknown) {
  return async (query: BalanceDataQuery) => {
    (queries[name] ??= []).push(query);
    return rows[name] ?? fallback;
  };
}

mock.module('@/features/cash-registers/data/balance/get-balance-payments.data', () => ({ getBalancePaymentsData: dataMock('payments', []) }));
mock.module('@/features/cash-registers/data/balance/get-balance-refunds.data', () => ({ getBalanceRefundsData: dataMock('refunds', []) }));
mock.module('@/features/cash-registers/data/balance/get-balance-movements.data', () => ({ getBalanceMovementsData: dataMock('movements', []) }));
mock.module('@/features/cash-registers/data/balance/get-balance-shift-differences.data', () => ({
  getBalanceShiftDifferencesData: dataMock('shifts', []),
}));
mock.module('@/features/cash-registers/data/balance/get-balance-store-expenses.data', () => ({
  getBalanceStoreExpensesData: dataMock('storeExpenses', []),
}));
mock.module('@/features/cash-registers/data/balance/get-balance-sales-and-costs.data', () => ({
  getBalanceSalesAndCostsData: dataMock('salesAndCosts', ZERO_SALES),
}));
mock.module('@/features/cash-registers/data/balance/list-balance-store-expenses.data', () => ({
  listBalanceStoreExpensesData: dataMock('storeExpenseItems', []),
}));

const { balanceFiltersSchema } = await import('@/features/cash-registers/schemas/balance-filters.schema');
const { getBalanceReportService, resolveBalanceFilters } = await import('@/features/cash-registers/services/get-balance-report.service');

/** What the page does with the URL. */
const cast = (raw: Record<string, unknown>) => balanceFiltersSchema.cast(raw, { stripUnknown: true });

// 2026-11-15 10:00 ART
const NOW = new Date('2026-11-15T13:00:00Z');

describe('balanceFiltersSchema', () => {
  it('sin nada: todo null, nunca rechaza', () => {
    expect(cast({})).toEqual({ from: null, to: null, branchId: null, registerId: null, cashierUserId: null });
  });

  it('días válidos y ids recortados', () => {
    expect(cast({ from: '2026-11-01', to: ' 2026-11-07 ', branchId: ' b1 ', registerId: 'r1', cashierUserId: 'u1' })).toEqual({
      from: '2026-11-01',
      to: '2026-11-07',
      branchId: 'b1',
      registerId: 'r1',
      cashierUserId: 'u1',
    });
  });

  it('una fecha que no existe en el calendario se descarta (no se corre al mes siguiente)', () => {
    expect(cast({ from: '2026-02-31', to: '2026-02-29' })).toMatchObject({ from: null, to: null });
    expect(cast({ from: '2026-13-01', to: '2026-00-10' })).toMatchObject({ from: null, to: null });
    // 2028 is a leap year
    expect(cast({ from: '2028-02-29' }).from).toBe('2028-02-29');
  });

  it('un año de menos de tres cifras significativas (Date.UTC lo llevaría a 19xx) se descarta', () => {
    expect(cast({ from: '0050-01-01' }).from).toBeNull();
  });

  it('formatos ilegibles o vacíos: null', () => {
    expect(cast({ from: '15/11/2026', to: '2026-1-5' })).toMatchObject({ from: null, to: null });
    expect(cast({ from: '', to: '   ' })).toMatchObject({ from: null, to: null });
    expect(cast({ from: 'abc', branchId: '', registerId: '   ' })).toMatchObject({ from: null, branchId: null, registerId: null });
  });

  it('una clave repetida (?from=a&from=b) toma la primera', () => {
    expect(cast({ from: ['2026-11-02', '2026-11-03'], branchId: ['b1', 'b2'] })).toMatchObject({ from: '2026-11-02', branchId: 'b1' });
  });

  it('claves desconocidas se ignoran', () => {
    expect(Object.keys(cast({ from: '2026-11-02', page: '3', storeId: 'otra' })).sort()).toEqual(['branchId', 'cashierUserId', 'from', 'registerId', 'to']);
  });
});

describe('resolveBalanceFilters', () => {
  const base = { from: null, to: null, branchId: null, registerId: null, cashierUserId: null };

  it('sin días: los últimos 7 días argentinos con hoy', () => {
    expect(resolveBalanceFilters(base, NOW)).toEqual({ ...base, from: '2026-11-09', to: '2026-11-15', rangeCapped: false });
  });

  it('"hoy" es el día argentino: a las 22:00 ART del 15 (01:00 UTC del 16) sigue siendo el 15', () => {
    expect(resolveBalanceFilters(base, new Date('2026-11-16T01:00:00Z'))).toMatchObject({ from: '2026-11-09', to: '2026-11-15' });
  });

  it('el período por defecto cruza bien un cambio de mes', () => {
    expect(resolveBalanceFilters(base, new Date('2026-12-03T15:00:00Z'))).toMatchObject({ from: '2026-11-27', to: '2026-12-03' });
  });

  it('con un solo día, ese día', () => {
    expect(resolveBalanceFilters({ ...base, from: '2026-11-03' }, NOW)).toMatchObject({ from: '2026-11-03', to: '2026-11-03' });
    expect(resolveBalanceFilters({ ...base, to: '2026-11-04' }, NOW)).toMatchObject({ from: '2026-11-04', to: '2026-11-04' });
  });

  it('días al revés se invierten', () => {
    expect(resolveBalanceFilters({ ...base, from: '2026-11-10', to: '2026-11-01' }, NOW)).toMatchObject({ from: '2026-11-01', to: '2026-11-10', rangeCapped: false });
  });

  it('los filtros de sucursal, caja y cajero pasan tal cual', () => {
    expect(resolveBalanceFilters({ ...base, branchId: 'b1', registerId: 'r1', cashierUserId: 'u1' }, NOW)).toMatchObject({
      branchId: 'b1',
      registerId: 'r1',
      cashierUserId: 'u1',
    });
  });

  it('366 días con los dos extremos: no se acota', () => {
    // 2025-11-16 .. 2026-11-16 is 366 days both ends included
    expect(resolveBalanceFilters({ ...base, from: '2025-11-16', to: '2026-11-16' }, NOW)).toMatchObject({
      from: '2025-11-16',
      to: '2026-11-16',
      rangeCapped: false,
    });
  });

  it('367 días: conserva "hasta", mueve "desde" a 366 días y lo marca', () => {
    expect(resolveBalanceFilters({ ...base, from: '2025-11-15', to: '2026-11-16' }, NOW)).toEqual({
      ...base,
      from: '2025-11-16',
      to: '2026-11-16',
      rangeCapped: true,
    });
  });

  it('desde el año 2000: se acota a 366 días (año bisiesto en el medio)', () => {
    const resolved = resolveBalanceFilters({ ...base, from: '2000-01-01', to: '2028-03-01' }, NOW);
    // 2027-03-02 .. 2028-03-01 crosses 2028-02-29: 366 days
    expect(resolved).toMatchObject({ from: '2027-03-02', to: '2028-03-01', rangeCapped: true });
  });

  it('al revés y largo: primero invierte y después acota', () => {
    expect(resolveBalanceFilters({ ...base, from: '2026-11-16', to: '2020-01-01' }, NOW)).toMatchObject({
      from: '2025-11-16',
      to: '2026-11-16',
      rangeCapped: true,
    });
  });
});

describe('getBalanceReportService (datos simulados)', () => {
  const filters: BalanceFilters = { from: '2026-11-09', to: '2026-11-15', branchId: 'b1', registerId: null, cashierUserId: null, rangeCapped: false };

  beforeEach(() => {
    for (const key of Object.keys(queries)) delete queries[key];
    for (const key of Object.keys(rows)) delete rows[key];
  });

  it('convierte los días en el primer y el último instante argentino y pasa la misma consulta a todos', async () => {
    await getBalanceReportService('store-1', filters);
    const expected = {
      storeId: 'store-1',
      from: new Date('2026-11-09T03:00:00.000Z'),
      to: new Date('2026-11-16T02:59:59.999Z'),
      branchId: 'b1',
      registerId: null,
      cashierUserId: null,
    };
    for (const name of ['payments', 'refunds', 'movements', 'shifts', 'storeExpenses', 'salesAndCosts']) {
      expect(queries[name]).toEqual([expected]);
    }
  });

  it('sin nada en el período: vacío, sin filtro de caja', async () => {
    const report = await getBalanceReportService('store-1', filters);
    expect(report.isEmpty).toBe(true);
    expect(report.hasCashScope).toBe(false);
    expect(report.filters).toBe(filters);
    expect(report.resultWithCosts.withCosts).toBe(true);
    expect(report.resultWithoutCosts.withCosts).toBe(false);
  });

  it('con solo ventas (sin cobros en el período) no está vacío', async () => {
    rows.salesAndCosts = { ...ZERO_SALES, salesGross: 1000 };
    expect((await getBalanceReportService('store-1', filters)).isEmpty).toBe(false);
  });

  it('con solo un movimiento no está vacío', async () => {
    rows.movements = [{ type: 'INCOME', category: 'CHANGE_FUND', amount: 100, registerId: 'r1', shiftId: 's1', cashierUserId: 'u1' }];
    expect((await getBalanceReportService('store-1', filters)).isEmpty).toBe(false);
  });

  it('con filtro de caja o de cajero: hasCashScope, y el resultado usa todos los movimientos de la sucursal', async () => {
    rows.movements = [
      { type: 'EXPENSE', category: 'STORE_EXPENSE', amount: 100, registerId: 'r1', shiftId: 's1', cashierUserId: 'u1' },
      { type: 'EXPENSE', category: 'STORE_EXPENSE', amount: 50, registerId: 'r2', shiftId: 's2', cashierUserId: 'u2' },
    ];
    const byRegister = await getBalanceReportService('store-1', { ...filters, registerId: 'r1' });
    expect(byRegister.hasCashScope).toBe(true);
    expect(byRegister.flow.movements.map((line) => line.amount)).toEqual([100]);
    expect(byRegister.resultWithCosts.lines.find((line) => line.kind === 'EXPENSE')?.amount).toBe(-150);

    const byCashier = await getBalanceReportService('store-1', { ...filters, cashierUserId: 'u2' });
    expect(byCashier.hasCashScope).toBe(true);
    expect(byCashier.flow.movements.map((line) => line.amount)).toEqual([50]);
  });
});
