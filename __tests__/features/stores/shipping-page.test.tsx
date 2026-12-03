/**
 * shipping page (settings reorganization, stage 6a)
 *
 * `settings/shipping/page.tsx`:
 * - no access / deleted store -> notFound();
 * - an employee without `can_manage_store` gets `StoreAccessDenied` (nothing is mounted);
 * - the owner and an employee with `can_manage_store` get the page: shipping and minimums/tax sections,
 *   inside the real `PaymentsAccordionProvider` with `initialSection="shipping"`;
 * - `generateMetadata` uses `store.settings.shipping`.
 *
 * `next-intl/server` is replaced by `createTranslator` over the real messages (same as payments-page.test.tsx).
 * The async sections are replaced by markers that read the accordion context.
 */

import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { createTranslator } from 'next-intl';
import { useContext } from 'react';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { render } from '@/__tests__/helpers/render-with-intl';
import type { StoreAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types';
import { PaymentsAccordionContext } from '@/features/stores/contexts/payments-accordion-context';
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

function section(testId: string) {
  function Section(props: { storeId?: string }) {
    const ctx = useContext(PaymentsAccordionContext);
    return <div data-testid={testId} data-store-id={props.storeId} data-expanded={String(ctx?.expanded)} />;
  }
  return Section;
}
function marker(testId: string) {
  function Marker() {
    return <div data-testid={testId} />;
  }
  return Marker;
}

const SETTINGS = '@/features/stores/components/settings/payments';
mock.module(`${SETTINGS}/payments-shipping-settings-section`, () => ({ PaymentsShippingSettingsSection: section('shipping') }));
mock.module(`${SETTINGS}/payments-shipping-settings-skeleton`, () => ({ PaymentsShippingSettingsSkeleton: marker('sk-shipping') }));
mock.module(`${SETTINGS}/payments-minimums-taxes-section`, () => ({ PaymentsMinimumsTaxesSection: section('minimums') }));
mock.module(`${SETTINGS}/payments-minimums-taxes-skeleton`, () => ({ PaymentsMinimumsTaxesSkeleton: marker('sk-minimums') }));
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
  const { default: StoreShippingPage } = await import('@/app/[locale]/(private)/stores/[subdomain]/settings/shipping/page');
  try {
    const element = await StoreShippingPage({ params: Promise.resolve({ subdomain: 'lo-de-mauri', locale: 'es' }) } as never);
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

describe('shipping page: access', () => {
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
    expect(view.queryByTestId('shipping')).toBeNull();
    expect(view.queryByTestId('minimums')).toBeNull();
  });
});

describe('shipping page: contenido', () => {
  it('el dueño: monta envío y mínimos/impuesto con el id de la tienda', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    expect(view.queryByTestId('access-denied')).toBeNull();
    expect(view.getByTestId('shipping').getAttribute('data-store-id')).toBe('store-1');
    expect(view.getByTestId('minimums').getAttribute('data-store-id')).toBe('store-1');
  });

  it('empleado con can_manage_store: entra y ve las dos tarjetas', async () => {
    access = employeeAccess(true);
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    expect(view.queryByTestId('access-denied')).toBeNull();
    expect(view.getByTestId('shipping')).toBeTruthy();
    expect(view.getByTestId('minimums')).toBeTruthy();
  });

  it('el proveedor del acordeón arranca con "shipping" abierto', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    expect(view.getByTestId('shipping').getAttribute('data-expanded')).toBe('shipping');
    expect(view.getByTestId('minimums').getAttribute('data-expanded')).toBe('shipping');
  });

  it('envío va antes que mínimos e impuesto', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    const a = view.getByTestId('shipping');
    const b = view.getByTestId('minimums');
    expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('no monta medios de pago ni la conexión de Mercado Pago', async () => {
    const { element } = await runPage();
    const view = render(element as React.ReactElement);
    expect(view.queryByTestId('payment-settings')).toBeNull();
    expect(view.queryByTestId('mp-connect-section')).toBeNull();
  });
});

describe('shipping page: generateMetadata', () => {
  it('usa store.settings.shipping', async () => {
    const { generateMetadata } = await import('@/app/[locale]/(private)/stores/[subdomain]/settings/shipping/page');
    const meta = await generateMetadata();
    expect(meta.title).toBe('Envíos y límites');
    expect(String(meta.description).length).toBeGreaterThan(0);
  });
});
