/**
 * mp-account page (settings reorganization, stage 5)
 *
 * `settings/payments/mp-account/page.tsx` keeps only the balance and the recent payments:
 * - no access / deleted store -> notFound();
 * - only the owner gets in (an employee, even with `can_manage_store`, gets `StoreAccessDenied`);
 * - always shows "Volver a Cobros" pointing at `settings/payments`;
 * - connected (`CONNECTED`): balance and recent payments, no warning;
 * - not connected (no row, `NEEDS_REAUTH`, `DISCONNECTED`...): the warning with a link to Cobros and
 *   neither the balance nor the payments;
 * - it does not mount the connection card (`PaymentsMercadoPagoConnectSection`).
 *
 * `next-intl/server` cannot run outside a Next request: it is replaced by `createTranslator` over the
 * real Spanish messages (same as balance-page-guard.test.tsx). Data and the async fetchers are mocked.
 */

import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { createTranslator } from 'next-intl';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { render } from '@/__tests__/helpers/render-with-intl';
import type { StoreAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types';
import messages from '@/messages/es.json';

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

let connection: { status: string } | null = null;
const connectionCalls: string[] = [];
mock.module('@/features/marketplace/data/get-store-mp-connection.data', () => ({
  getStoreMpConnectionData: async (storeId: string) => {
    connectionCalls.push(storeId);
    return connection;
  },
}));

// Async server components: replaced by markers that record the props they receive
mock.module('@/features/marketplace/components/mp-account-balance-fetcher', () => ({
  MpAccountBalanceFetcher: ({ storeId }: { storeId: string }) => <div data-testid="balance" data-store-id={storeId} />,
}));
mock.module('@/features/marketplace/components/mp-account-balance-skeleton', () => ({ MpAccountBalanceSkeleton: () => <div /> }));
mock.module('@/features/marketplace/components/mp-recent-payments-fetcher', () => ({
  MpRecentPaymentsFetcher: ({ storeId }: { storeId: string }) => <div data-testid="recent-payments" data-store-id={storeId} />,
}));
mock.module('@/features/marketplace/components/mp-recent-payments-skeleton', () => ({ MpRecentPaymentsSkeleton: () => <div /> }));
mock.module('@/features/marketplace/components/payments-mercadopago-connect-section', () => ({
  PaymentsMercadoPagoConnectSection: () => <div data-testid="mp-connect-section" />,
}));
mock.module('@/features/marketplace/components/mercadopago-connect-card', () => ({
  MercadoPagoConnectCard: () => <div data-testid="mp-connect-card" />,
}));
mock.module('@/features/stores/components/store-access-denied', () => ({
  StoreAccessDenied: ({ storeName, backHref }: { storeName: string; backHref: string }) => (
    <div data-testid="access-denied" data-store-name={storeName} data-back-href={backHref} />
  ),
}));

const acc = messages.store.marketplace.accountDashboard;
const PAYMENTS_HREF = '/es/stores/lo-de-mauri/settings/payments';

const NO_PERMISSIONS = {
  can_create_orders: true,
  can_update_orders: true,
  can_manage_store: false,
} as StoreEmployeePermissions;

function storeOf(deletedAt: Date | null = null) {
  return { id: 'store-1', name: 'Lo de Mauri', subdomain: 'lo-de-mauri', logoUrl: null, deletedAt, ownerId: 'owner' };
}
const ownerAccess = (deletedAt: Date | null = null) =>
  ({ store: storeOf(deletedAt), isOwner: true, permissions: null }) as unknown as StoreAccessContext;
const employeeAccess = (permissions: Partial<StoreEmployeePermissions> = {}) =>
  ({ store: storeOf(), isOwner: false, permissions: { ...NO_PERMISSIONS, ...permissions } }) as unknown as StoreAccessContext;

async function runPage() {
  const { default: MpAccountPage } = await import('@/app/[locale]/(private)/stores/[subdomain]/settings/payments/mp-account/page');
  try {
    const element = await MpAccountPage({ params: Promise.resolve({ subdomain: 'lo-de-mauri', locale: 'es' }) } as never);
    return { element, notFound: false };
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? '';
    if (digest.includes('404')) return { element: null, notFound: true };
    throw error;
  }
}

beforeEach(() => {
  access = ownerAccess();
  connection = { status: 'CONNECTED' };
  connectionCalls.length = 0;
});
afterEach(cleanup);

describe('mp-account page: access', () => {
  it('sin acceso a la tienda: notFound() y no lee la conexión', async () => {
    access = null;
    expect((await runPage()).notFound).toBe(true);
    expect(connectionCalls).toHaveLength(0);
  });

  it('tienda borrada: notFound()', async () => {
    access = ownerAccess(new Date());
    expect((await runPage()).notFound).toBe(true);
    expect(connectionCalls).toHaveLength(0);
  });

  it('empleado sin permiso: StoreAccessDenied, sin leer la conexión', async () => {
    access = employeeAccess();
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    const denied = view.getByTestId('access-denied');
    expect(denied.getAttribute('data-store-name')).toBe('Lo de Mauri');
    expect(denied.getAttribute('data-back-href')).toBe('/es/stores/lo-de-mauri');
    expect(view.queryByTestId('balance')).toBeNull();
    expect(connectionCalls).toHaveLength(0);
  });

  it('empleado con can_manage_store: sigue siendo solo para el dueño', async () => {
    access = employeeAccess({ can_manage_store: true });
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    expect(view.getByTestId('access-denied')).toBeTruthy();
    expect(view.queryByTestId('balance')).toBeNull();
    expect(view.queryByTestId('recent-payments')).toBeNull();
    expect(connectionCalls).toHaveLength(0);
  });
});

describe('mp-account page: conectado', () => {
  it('el dueño ve saldo y pagos recientes de su tienda, sin aviso', async () => {
    const { element, notFound } = await runPage();
    expect(notFound).toBe(false);
    const view = render(element as React.ReactElement);
    expect(view.getByText(acc.title)).toBeTruthy();
    expect(view.getByTestId('balance').getAttribute('data-store-id')).toBe('store-1');
    expect(view.getByTestId('recent-payments').getAttribute('data-store-id')).toBe('store-1');
    expect(view.queryByText(acc.notConnected)).toBeNull();
    expect(view.queryByText(acc.goToPayments)).toBeNull();
    expect(connectionCalls).toEqual(['store-1']);
  });

  it('muestra "Volver a Cobros" apuntando a settings/payments', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    const back = view.getByRole('link', { name: acc.backToPayments });
    expect(back.getAttribute('href')).toBe(PAYMENTS_HREF);
  });

  it('no monta la tarjeta de conexión', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    expect(view.queryByTestId('mp-connect-section')).toBeNull();
    expect(view.queryByTestId('mp-connect-card')).toBeNull();
  });
});

describe('mp-account page: no conectado', () => {
  const notConnectedStates: [string, { status: string } | null][] = [
    ['sin fila de conexión', null],
    ['NEEDS_REAUTH', { status: 'NEEDS_REAUTH' }],
    ['DISCONNECTED', { status: 'DISCONNECTED' }],
  ];

  for (const [label, value] of notConnectedStates) {
    it(`${label}: aviso con enlace a Cobros, sin saldo ni pagos`, async () => {
      connection = value;
      const { element } = await runPage();
      const view = render(element as React.ReactElement);
      expect(view.getByText(acc.notConnected)).toBeTruthy();
      expect(view.getByRole('link', { name: acc.goToPayments }).getAttribute('href')).toBe(PAYMENTS_HREF);
      expect(view.getByRole('link', { name: acc.backToPayments }).getAttribute('href')).toBe(PAYMENTS_HREF);
      expect(view.queryByTestId('balance')).toBeNull();
      expect(view.queryByTestId('recent-payments')).toBeNull();
      expect(view.queryByTestId('mp-connect-section')).toBeNull();
      expect(view.queryByTestId('mp-connect-card')).toBeNull();
    });
  }
});
