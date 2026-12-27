/**
 * payments page (settings reorganization, stage 5)
 *
 * `settings/payments/page.tsx`:
 * - no access / deleted store -> notFound();
 * - an employee without `can_manage_store` gets `StoreAccessDenied` (nothing is mounted);
 * - the owner and an employee with `can_manage_store` get the page, with the Mercado Pago connection
 *   section FIRST (before the payment-methods section) and `isOwner` true / false respectively;
 * - shipping and minimums/tax are NOT mounted any more (stage 6b moved them to settings/shipping); what stays is
 *   Mercado Pago, the payment methods and the reservation deadlines.
 *
 * `next-intl/server` is replaced by `createTranslator` over the real Spanish messages (same as
 * balance-page-guard.test.tsx). The async sections are replaced by markers.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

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

function marker(testId: string) {
  function Marker() {
    return <div data-testid={testId} />;
  }
  return Marker;
}

mock.module('@/features/marketplace/components/mercadopago-connect-skeleton', () => ({ MercadoPagoConnectSkeleton: marker('mp-skeleton') }));
mock.module('@/features/marketplace/components/payments-mercadopago-connect-section', () => ({
  PaymentsMercadoPagoConnectSection: (props: { storeId: string; subdomain: string; locale: string; isOwner: boolean }) => (
    <div
      data-testid="mp-connect-section"
      data-store-id={props.storeId}
      data-subdomain={props.subdomain}
      data-locale={props.locale}
      data-is-owner={String(props.isOwner)}
    />
  ),
}));
const SETTINGS = '@/features/stores/components/settings/payments';
mock.module(`${SETTINGS}/payments-payment-settings-section`, () => ({ PaymentsPaymentSettingsSection: marker('payment-settings') }));
mock.module(`${SETTINGS}/payments-payment-settings-skeleton`, () => ({ PaymentsPaymentSettingsSkeleton: marker('sk-payment') }));
mock.module(`${SETTINGS}/payments-shipping-settings-section`, () => ({ PaymentsShippingSettingsSection: marker('shipping') }));
mock.module(`${SETTINGS}/payments-shipping-settings-skeleton`, () => ({ PaymentsShippingSettingsSkeleton: marker('sk-shipping') }));
mock.module(`${SETTINGS}/payments-minimums-taxes-section`, () => ({ PaymentsMinimumsTaxesSection: marker('minimums') }));
mock.module(`${SETTINGS}/payments-minimums-taxes-skeleton`, () => ({ PaymentsMinimumsTaxesSkeleton: marker('sk-minimums') }));
mock.module(`${SETTINGS}/payments-reservation-deadlines-section`, () => ({ PaymentsReservationDeadlinesSection: marker('deadlines') }));
mock.module('@/features/stores/components/store-access-denied', () => ({
  StoreAccessDenied: ({ storeName, backHref }: { storeName: string; backHref: string }) => (
    <div data-testid="access-denied" data-store-name={storeName} data-back-href={backHref} />
  ),
}));

const storeOf = (deletedAt: Date | null = null) => ({
  id: 'store-1',
  name: 'Lo de Mauri',
  subdomain: 'lo-de-mauri',
  logoUrl: null,
  deletedAt,
  ownerId: 'owner',
});
const ownerAccess = (deletedAt: Date | null = null) =>
  ({ store: storeOf(deletedAt), isOwner: true, permissions: null }) as unknown as StoreAccessContext;
const employeeAccess = (canManageStore: boolean) =>
  ({
    store: storeOf(),
    isOwner: false,
    permissions: { can_create_orders: true, can_manage_store: canManageStore } as StoreEmployeePermissions,
  }) as unknown as StoreAccessContext;

async function runPage() {
  const { default: StorePaymentsPage } = await import('@/app/[locale]/(private)/stores/[subdomain]/settings/payments/page');
  try {
    const element = await StorePaymentsPage({ params: Promise.resolve({ subdomain: 'lo-de-mauri', locale: 'es' }) } as never);
    return { element, notFound: false };
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? '';
    if (digest.includes('404')) return { element: null, notFound: true };
    throw error;
  }
}

beforeEach(() => {
  access = ownerAccess();
});
afterEach(cleanup);

describe('payments page: access', () => {
  it('sin acceso: notFound()', async () => {
    access = null;
    expect((await runPage()).notFound).toBe(true);
  });

  it('tienda borrada: notFound()', async () => {
    access = ownerAccess(new Date());
    expect((await runPage()).notFound).toBe(true);
  });

  it('empleado sin can_manage_store: StoreAccessDenied y no monta nada', async () => {
    access = employeeAccess(false);
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    const denied = view.getByTestId('access-denied');
    expect(denied.getAttribute('data-store-name')).toBe('Lo de Mauri');
    expect(denied.getAttribute('data-back-href')).toBe('/es/stores/lo-de-mauri');
    expect(view.queryByTestId('mp-connect-section')).toBeNull();
    expect(view.queryByTestId('payment-settings')).toBeNull();
  });
});

describe('payments page: tarjeta de Mercado Pago', () => {
  it('el dueño: la sección de MP con isOwner verdadero y los datos de la tienda', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    const mp = view.getByTestId('mp-connect-section');
    expect(mp.getAttribute('data-is-owner')).toBe('true');
    expect(mp.getAttribute('data-store-id')).toBe('store-1');
    expect(mp.getAttribute('data-subdomain')).toBe('lo-de-mauri');
    expect(mp.getAttribute('data-locale')).toBe('es');
  });

  it('empleado con can_manage_store: entra y la sección de MP recibe isOwner falso', async () => {
    access = employeeAccess(true);
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    expect(view.queryByTestId('access-denied')).toBeNull();
    expect(view.getByTestId('mp-connect-section').getAttribute('data-is-owner')).toBe('false');
  });

  it('la tarjeta de MP va arriba, antes de los medios de pago', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    const mp = view.getByTestId('mp-connect-section');
    const payment = view.getByTestId('payment-settings');
    expect(mp.compareDocumentPosition(payment) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('quedan MP, medios de pago y plazos de reserva, en ese orden', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    const ids = ['mp-connect-section', 'payment-settings', 'deadlines'];
    for (const id of ids) expect(view.getByTestId(id)).toBeTruthy();
    for (let i = 0; i < ids.length - 1; i += 1) {
      const a = view.getByTestId(ids[i]);
      const b = view.getByTestId(ids[i + 1]);
      expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('ya no monta envío ni mínimos/impuesto (ni sus esqueletos): viven en settings/shipping', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    for (const id of ['shipping', 'sk-shipping', 'minimums', 'sk-minimums']) {
      expect(view.queryByTestId(id)).toBeNull();
    }
  });

  it('tampoco para el empleado con can_manage_store', async () => {
    access = employeeAccess(true);
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    expect(view.queryByTestId('shipping')).toBeNull();
    expect(view.queryByTestId('minimums')).toBeNull();
    expect(view.getByTestId('payment-settings')).toBeTruthy();
  });
});

describe('payments page: código', () => {
  it('el archivo de la página ya no importa las secciones de envío ni de mínimos', () => {
    const source = readFileSync(
      path.join(process.cwd(), 'app/[locale]/(private)/stores/[subdomain]/settings/payments/page.tsx'),
      'utf8',
    );
    expect(source).not.toMatch(/shipping/i);
    expect(source).not.toMatch(/minimums/i);
  });
});
