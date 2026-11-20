/**
 * Balance page — guard (cash registers stage 17, spec §4.14, §4.18, §7)
 *
 * `app/[locale]/(private)/stores/[subdomain]/analytics/balance/page.tsx`
 * answers `notFound()` (the route looks like it does not exist), without
 * reading the report, when:
 * - the person has no access to the store;
 * - the store is deleted;
 * - the store is outside the release flag (owner included);
 * - the person is an employee without `can_view_reports` (even supervising
 *   the cash registers or managing branches).
 * It renders the balance for the owner (always) and for an employee with
 * `can_view_reports`, with the filters cast from the URL (an impossible day is
 * dropped, the default week is used) and the report read for this store.
 * A failing report shows the error state with "Reintentar", not a crash.
 *
 * `next-intl/server` cannot run outside a Next request: it is replaced by
 * `createTranslator` over the real Spanish messages (as in
 * cash-shift-print-page.test.tsx). The data functions are mocked.
 */

import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { createTranslator } from 'next-intl';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { render } from '@/__tests__/helpers/render-with-intl';
import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import type { BalanceDataQuery } from '@/features/cash-registers/types/cash-registers.types';
import type { StoreAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types';
import messages from '@/messages/es.json';

const PREVIEW_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];

mock.module('next-intl/server', () => ({
  getTranslations: async (namespace?: string) => createTranslator({ locale: 'es', messages, namespace: namespace as never }),
}));

mock.module('@/features/auth/utils', () =>
  mockBarrelExports('features/auth/utils/index.ts', { requireAuth: async () => ({ dbUser: { id: 'viewer' } }) }),
);

let access: StoreAccessContext | null = null;
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: async () => access,
  getStoreAccessContextByIdData: async () => access,
}));

mock.module('@/features/stores/data/get-store-branches.data', () => ({
  getStoreBranchesData: async () => [{ id: 'branch-1', name: 'Centro' }],
}));
mock.module('@/features/cash-registers/data/balance/list-balance-registers.data', () => ({
  listBalanceRegistersData: async () => [],
}));
mock.module('@/features/cash-registers/data/list-cash-shift-cashiers.data', () => ({
  listCashShiftCashiersData: async () => [],
}));

/** Every balance data function is mocked: the real service and filter resolver run on top of them. */
const reportCalls: [string, BalanceDataQuery][] = [];
let reportFails = false;
mock.module('@/features/cash-registers/data/balance/get-balance-payments.data', () => ({
  getBalancePaymentsData: async (query: BalanceDataQuery) => {
    reportCalls.push([query.storeId, query]);
    if (reportFails) throw new Error('db down');
    return [];
  },
}));
mock.module('@/features/cash-registers/data/balance/get-balance-refunds.data', () => ({ getBalanceRefundsData: async () => [] }));
mock.module('@/features/cash-registers/data/balance/get-balance-movements.data', () => ({ getBalanceMovementsData: async () => [] }));
mock.module('@/features/cash-registers/data/balance/get-balance-shift-differences.data', () => ({ getBalanceShiftDifferencesData: async () => [] }));
mock.module('@/features/cash-registers/data/balance/get-balance-store-expenses.data', () => ({ getBalanceStoreExpensesData: async () => [] }));
mock.module('@/features/cash-registers/data/balance/list-balance-store-expenses.data', () => ({ listBalanceStoreExpensesData: async () => [] }));
mock.module('@/features/cash-registers/data/balance/get-balance-sales-and-costs.data', () => ({
  getBalanceSalesAndCostsData: async () => ({
    salesGross: 0,
    salesTax: 0,
    refundsGross: 0,
    refundsTax: 0,
    soldCost: 0,
    restockedCost: 0,
    hasEstimatedCosts: false,
  }),
}));

/** The Argentine days of a query (what the filters resolved to). */
const daysOf = (query: BalanceDataQuery) => ({
  from: new Date(query.from.getTime() + 3 * 3600_000).toISOString().slice(0, 10),
  to: new Date(query.to.getTime() - 3 * 3600_000).toISOString().slice(0, 10),
});

const NO_PERMISSIONS = {
  can_create_orders: true,
  can_update_orders: true,
  can_create_products: false,
  can_update_products: false,
  can_manage_stock: false,
  can_approve_batch_adjustments: false,
  can_process_refunds: false,
  can_view_reports: false,
  can_manage_employees: false,
  can_manage_branches: false,
  can_manage_store: false,
  can_manage_promotions: false,
  can_operate_cash_register: true,
  can_record_cash_movements: true,
  can_supervise_cash_registers: false,
} as StoreEmployeePermissions;

function storeOf(id: string, deletedAt: Date | null = null) {
  return { id, name: 'Lo de Mauri', subdomain: 'lo-de-mauri', logoUrl: null, deletedAt, ownerId: 'owner' };
}
function employeeAccess(permissions: Partial<StoreEmployeePermissions> = {}): StoreAccessContext {
  return { store: storeOf(PREVIEW_STORE_ID), isOwner: false, permissions: { ...NO_PERMISSIONS, ...permissions } } as unknown as StoreAccessContext;
}
function ownerAccess(storeId = PREVIEW_STORE_ID, deletedAt: Date | null = null): StoreAccessContext {
  return { store: storeOf(storeId, deletedAt), isOwner: true, permissions: null } as unknown as StoreAccessContext;
}

async function runPage(searchParams: Record<string, string | string[] | undefined> = {}) {
  const { default: BalancePage } = await import('@/app/[locale]/(private)/stores/[subdomain]/analytics/balance/page');
  try {
    const element = await BalancePage({
      params: Promise.resolve({ subdomain: 'lo-de-mauri', locale: 'es' }),
      searchParams: Promise.resolve(searchParams),
    });
    return { element, notFound: false };
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? '';
    if (digest.includes('404')) return { element: null, notFound: true };
    throw error;
  }
}

beforeEach(() => {
  access = ownerAccess();
  reportCalls.length = 0;
  reportFails = false;
});
afterEach(cleanup);

describe('BalancePage: notFound()', () => {
  it('sin acceso a la tienda', async () => {
    access = null;
    expect((await runPage()).notFound).toBe(true);
    expect(reportCalls).toHaveLength(0);
  });

  it('con la tienda borrada', async () => {
    access = ownerAccess(PREVIEW_STORE_ID, new Date());
    expect((await runPage()).notFound).toBe(true);
    expect(reportCalls).toHaveLength(0);
  });

  it('fuera de la bandera, aunque sea el dueño', async () => {
    access = ownerAccess('some-real-store-id');
    expect((await runPage()).notFound).toBe(true);
    expect(reportCalls).toHaveLength(0);
  });

  it('empleado sin "Ver reportes", aunque supervise cajas y administre sucursales', async () => {
    access = employeeAccess({ can_supervise_cash_registers: true, can_manage_branches: true });
    expect((await runPage()).notFound).toBe(true);
    expect(reportCalls).toHaveLength(0);
  });
});

describe('BalancePage: muestra el balance', () => {
  it('al dueño, siempre, con la semana por defecto', async () => {
    const { element, notFound } = await runPage();
    expect(notFound).toBe(false);
    expect(reportCalls).toHaveLength(1);
    expect(reportCalls[0][0]).toBe(PREVIEW_STORE_ID);
    expect(reportCalls[0][1]).toMatchObject({ branchId: null, registerId: null, cashierUserId: null });
    // Seven Argentine days, both included
    const { from, to } = daysOf(reportCalls[0][1]);
    expect((Date.parse(to) - Date.parse(from)) / 86400_000 + 1).toBe(7);
    const view = render(element as React.ReactElement);
    expect(view.getByText(messages.store.analytics.balance.pageTitle)).toBeTruthy();
    expect(view.queryByText(/se acotó/)).toBeNull();
  });

  it('al empleado con "Ver reportes"', async () => {
    access = employeeAccess({ can_view_reports: true });
    expect((await runPage()).notFound).toBe(false);
    expect(reportCalls).toHaveLength(1);
  });

  it('lee los filtros de la URL: los ids pasan (el primero si se repite) y un período largo se acota y lo dice', async () => {
    const { element } = await runPage({ from: '2020-01-01', to: '2026-11-10', branchId: 'branch-1', registerId: '', cashierUserId: ['u1', 'u2'] });
    expect(reportCalls[0][1]).toMatchObject({ storeId: PREVIEW_STORE_ID, branchId: 'branch-1', registerId: null, cashierUserId: 'u1' });
    expect(daysOf(reportCalls[0][1])).toEqual({ from: '2025-11-10', to: '2026-11-10' });
    const view = render(element as React.ReactElement);
    expect(view.getByText('El período se acotó a 366 días: el balance empieza el 10/11/2025.')).toBeTruthy();
  });

  it('una fecha imposible en la URL se descarta (no se corre al mes siguiente)', async () => {
    await runPage({ from: '2026-02-31', to: '2026-03-05' });
    // Only "to" is left, so that one day
    expect(daysOf(reportCalls[0][1])).toEqual({ from: '2026-03-05', to: '2026-03-05' });
  });

  it('si el reporte falla: el estado de error con "Reintentar", no una excepción', async () => {
    reportFails = true;
    const originalError = console.error;
    console.error = () => {};
    try {
      const { element, notFound } = await runPage();
      expect(notFound).toBe(false);
      const view = render(element as React.ReactElement);
      expect(view.getByText(messages.store.analytics.balance.loadError)).toBeTruthy();
      expect(view.getByRole('button', { name: /reintentar/i })).toBeTruthy();
    } finally {
      console.error = originalError;
    }
  });
});
