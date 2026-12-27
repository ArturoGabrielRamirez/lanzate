/**
 * PaymentsMercadoPagoConnectSection (settings reorganization, stage 5)
 *
 * It is the piece that `settings/payments/page.tsx` now mounts on top: a non-owner (an employee with
 * `can_manage_store`) gets the "solo dueño" notice and NO Mercado Pago action is called; the owner gets
 * the card with the data of the connection; a failed read renders nothing.
 * The section is an async server component: it is awaited and its result rendered.
 */

import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { createTranslator } from 'next-intl';

import { render } from '@/__tests__/helpers/render-with-intl';
import messages from '@/messages/es.json';

mock.module('next-intl/server', () => ({
  getTranslations: async (namespace?: string) => createTranslator({ locale: 'es', messages, namespace: namespace as never }),
}));

const actionCalls: string[] = [];
let actionResult: { hasError: boolean; payload: { status: string; accountType: string | null } | null } = {
  hasError: false,
  payload: { status: 'CONNECTED', accountType: 'personal' },
};
mock.module('@/features/marketplace/actions/get-mp-connect-section-data.action', () => ({
  getMpConnectSectionDataAction: async (storeId: string) => {
    actionCalls.push(storeId);
    return actionResult;
  },
}));
mock.module('@/features/marketplace/components/mercadopago-connect-card', () => ({
  MercadoPagoConnectCard: (props: { storeId: string; initialStatus: string; subdomain: string }) => (
    <div data-testid="mp-card" data-store-id={props.storeId} data-status={props.initialStatus} data-subdomain={props.subdomain} />
  ),
}));

const ownerOnly = messages.store.marketplace.ownerOnly;
const props = { storeId: 'store-1', subdomain: 'lo-de-mauri', locale: 'es' };

async function renderSection(isOwner: boolean) {
  const { PaymentsMercadoPagoConnectSection } = await import('@/features/marketplace/components/payments-mercadopago-connect-section');
  const element = await PaymentsMercadoPagoConnectSection({ ...props, isOwner } as never);
  return render(<>{element}</>);
}

beforeEach(() => {
  actionCalls.length = 0;
  actionResult = { hasError: false, payload: { status: 'CONNECTED', accountType: 'personal' } };
});
afterEach(cleanup);

describe('PaymentsMercadoPagoConnectSection', () => {
  it('no dueño: aviso "solo dueño" y no llama a la acción de MP', async () => {
    const view = await renderSection(false);
    expect(view.getByText(ownerOnly.title)).toBeTruthy();
    expect(view.getByText(ownerOnly.description)).toBeTruthy();
    expect(view.queryByTestId('mp-card')).toBeNull();
    expect(actionCalls).toHaveLength(0);
  });

  it('dueño: la tarjeta con el estado de la conexión de su tienda', async () => {
    const view = await renderSection(true);
    const card = view.getByTestId('mp-card');
    expect(card.getAttribute('data-store-id')).toBe('store-1');
    expect(card.getAttribute('data-status')).toBe('CONNECTED');
    expect(card.getAttribute('data-subdomain')).toBe('lo-de-mauri');
    expect(view.queryByText(ownerOnly.title)).toBeNull();
    expect(actionCalls).toEqual(['store-1']);
  });

  it('dueño con NEEDS_REAUTH: la tarjeta recibe ese estado (para reconectar)', async () => {
    actionResult = { hasError: false, payload: { status: 'NEEDS_REAUTH', accountType: null } };
    const view = await renderSection(true);
    expect(view.getByTestId('mp-card').getAttribute('data-status')).toBe('NEEDS_REAUTH');
  });

  it('dueño con la lectura fallida: no muestra nada', async () => {
    actionResult = { hasError: true, payload: null };
    const view = await renderSection(true);
    expect(view.queryByTestId('mp-card')).toBeNull();
    expect(view.queryByText(ownerOnly.title)).toBeNull();
  });
});
