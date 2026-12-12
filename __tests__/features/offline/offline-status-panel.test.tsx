/**
 * OfflineStatusPanel (offline stage 7, spec 7.2)
 *
 * The side sheet of the global indicator, top to bottom: sign-in banner, connection + readiness, "N of another user",
 * the empty state, Pendientes (the POS list), Rechazadas (with the reason, "Reintentar ahora" and "Descartar"),
 * Sincronizadas (with a link to the order), the saved data with "Actualizar" and the install button.
 * The saved-data reads (`useOfflineReadiness`), the install button and the discard action are fakes.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { ConnectivityHarness } from '@/__tests__/helpers/connectivity-harness';
import { createQueueValue, queuedOperation, queuedSale, syncedItem } from '@/__tests__/helpers/offline-queue-fixtures';
import type { QueueScenario } from '@/__tests__/helpers/offline-queue-fixtures';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@/__tests__/helpers/render-with-intl';
import {
  OFFLINE_REFRESH_DONE_EVENT,
  OFFLINE_REFRESH_REQUEST_EVENT,
} from '@/features/offline/constants/offline.constants';
import type { UseOfflineReadinessResult } from '@/features/offline/hooks/use-offline-readiness';
import { OfflineQueueContext } from '@/features/offline/providers/offline-queue-context';
import messages from '@/messages/es.json';


let readiness: UseOfflineReadinessResult = { state: 'ready', missingStoreNames: [], savedAt: '2026-12-08T10:00:00.000Z', stores: [] };
const readinessArgs: Array<[boolean, boolean]> = [];

mock.module('@/features/offline/hooks/use-offline-readiness', () => ({
  useOfflineReadiness: (enabled: boolean, online: boolean) => {
    readinessArgs.push([enabled, online]);

    return readiness;
  },
}));
mock.module('@/features/offline/components/install-app-button', () => ({
  InstallAppButton: ({ variant }: { variant?: string }) => <button type="button" data-testid="install-button" data-variant={variant}>install</button>,
}));
mock.module('@/features/offline/components/ios-install-instructions-dialog', () => ({
  IosInstallInstructionsDialog: () => null,
}));
const discardOfflineSaleAction = mock(async (_input: unknown) => ({ hasError: false, message: 'ok', payload: { discarded: true as const } }));
mock.module('@/features/sales/actions/discard-offline-sale.action', () => ({ discardOfflineSaleAction }));

const { OfflineStatusPanel } = await import('@/features/offline/components/offline-status-panel');

const t = messages.offline.status;
const onClose = mock(() => {});

function renderPanel(scenario: QueueScenario = {}, open = true) {
  const queue = createQueueValue(scenario);
  const view = render(
    <ConnectivityHarness initial={scenario.connectivity ?? 'online'}>
      <OfflineQueueContext.Provider value={queue.value}>
        <OfflineStatusPanel open={open} onClose={onClose} />
      </OfflineQueueContext.Provider>
    </ConnectivityHarness>
  );

  return { ...view, ...queue };
}

beforeEach(() => {
  readiness = { state: 'ready', missingStoreNames: [], savedAt: '2026-12-08T10:00:00.000Z', stores: [] };
  readinessArgs.length = 0;
  onClose.mockClear();
  discardOfflineSaleAction.mockClear();
  discardOfflineSaleAction.mockImplementation(async () => ({ hasError: false, message: 'ok', payload: { discarded: true as const } }));
});

afterEach(() => {
  cleanup();
});

describe('OfflineStatusPanel: open and closed', () => {
  it('closed: nothing is rendered', () => {
    renderPanel({}, false);

    expect(screen.queryByText(t.panelTitle)).toBeNull();
  });

  it('open: the title and the close button (which calls onClose)', () => {
    renderPanel();

    expect(screen.getAllByText(t.panelTitle).length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: t.close })[0]);

    expect(onClose).toHaveBeenCalled();
  });

  it('reads the saved data only while it is open, with the connection as the second argument', () => {
    renderPanel({ connectivity: 'offline' });

    expect(readinessArgs.at(-1)).toEqual([true, false]);
  });
});

describe('OfflineStatusPanel: connection and readiness', () => {
  it.each([
    ['online', t.connectionOnline],
    ['offline', t.connectionOffline],
    ['unreachable', t.connectionUnreachable],
  ] as const)('%s: the connection line says so', (connectivity, text) => {
    renderPanel({ connectivity });

    expect(screen.getByText(text)).toBeTruthy();
  });

  it('ready: "Listo para trabajar sin conexión"', () => {
    renderPanel();

    expect(screen.getByText(t.ready)).toBeTruthy();
  });

  it('preparing', () => {
    readiness = { ...readiness, state: 'preparing', savedAt: null };
    renderPanel();

    expect(screen.getByText(t.preparing)).toBeTruthy();
  });

  it('notReady with the stores that are missing: names them', () => {
    readiness = { ...readiness, state: 'notReady', missingStoreNames: ['Kiosco', 'Almacén'] };
    renderPanel();

    expect(screen.getByText('Falta el catálogo de «Kiosco, Almacén»')).toBeTruthy();
  });

  it('notReady with no store to name: the generic text', () => {
    readiness = { ...readiness, state: 'notReady', missingStoreNames: [], savedAt: null };
    renderPanel({ connectivity: 'offline' });

    expect(screen.getByText(t.notReady)).toBeTruthy();
  });
});

describe('OfflineStatusPanel: the lists', () => {
  it('nothing queued and nothing uploaded: the empty state, and no section', () => {
    renderPanel();

    expect(screen.getByText(t.emptyQueue)).toBeTruthy();
    expect(screen.queryByText(t.sectionPending)).toBeNull();
    expect(screen.queryByText(t.sectionRejected)).toBeNull();
    expect(screen.queryByText(t.sectionSynced)).toBeNull();
  });

  it('pending sales and operations are listed under "Pendientes", never the rejected ones', () => {
    renderPanel({
      orders: [queuedSale('a', { total: 1000 }), queuedSale('b', { status: 'requires_review', error: 'errors.order.itemsMin' })],
      cashShiftOperations: [queuedOperation('o1')],
    });

    const pending = screen.getByRole('region', { name: t.sectionPending });

    expect(within(pending).getAllByText(/\$/).length).toBeGreaterThan(0);
    expect(within(pending).queryByText(messages.store.sales.offline.status.requires_review)).toBeNull();
    expect(screen.queryByText(t.emptyQueue)).toBeNull();
  });

  it('a sale being sent shows the "Subiendo" spinner next to Pendientes', () => {
    renderPanel({ orders: [queuedSale('a', { status: 'syncing' })] });

    expect(screen.getByRole('status', { name: t.syncing })).toBeTruthy();
  });

  it('rejected ones are under "Rechazadas" with their reason, "Reintentar ahora" and "Descartar"', () => {
    const { retryNow } = renderPanel({ orders: [queuedSale('rej', { status: 'requires_review', error: 'Insufficient stock for variant v1' })] });

    const rejected = screen.getByRole('region', { name: t.sectionRejected });

    expect(within(rejected).getByText(messages.store.sales.offline.errors.insufficientStock)).toBeTruthy();
    expect(screen.queryByRole('region', { name: t.sectionPending })).toBeNull();

    fireEvent.click(within(rejected).getByRole('button', { name: messages.store.sales.offline.retryNow }));

    expect(retryNow).toHaveBeenCalledWith('rej');
    expect(within(rejected).getByRole('button', { name: messages.store.sales.offline.discard })).toBeTruthy();
  });

  it('"Descartar" confirms and discards with the store of the sale itself (not the screen\'s)', async () => {
    const { removeLocal } = renderPanel({ orders: [queuedSale('rej', { status: 'requires_review', storeId: 'store-9', error: 'errors.order.itemsMin' })] });

    fireEvent.click(screen.getByRole('button', { name: messages.store.sales.offline.discard }));
    fireEvent.click(await screen.findByRole('button', { name: messages.store.sales.offline.discardConfirm }));

    await waitFor(() => expect(removeLocal).toHaveBeenCalledWith('rej'));

    const input = discardOfflineSaleAction.mock.calls[0][0] as { storeId: string; clientReferenceId: string };

    expect(input.storeId).toBe('store-9');
    expect(input.clientReferenceId).toBe('rej');
  });

  it('a discard the server refuses keeps the sale on the device', async () => {
    discardOfflineSaleAction.mockImplementation(async () => ({ hasError: true, message: 'errors.sale.notAuthenticated', payload: null as never }));
    const { removeLocal } = renderPanel({ orders: [queuedSale('rej', { status: 'requires_review', error: 'errors.order.itemsMin' })] });

    fireEvent.click(screen.getByRole('button', { name: messages.store.sales.offline.discard }));
    fireEvent.click(await screen.findByRole('button', { name: messages.store.sales.offline.discardConfirm }));

    await waitFor(() => expect(discardOfflineSaleAction).toHaveBeenCalledTimes(1));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });

    expect(removeLocal).not.toHaveBeenCalled();
  });

  it('Sincronizadas: the sale with its number and total, and a link to the order when the store is in the saved session', () => {
    readiness = {
      ...readiness,
      stores: [{ id: 's1', subdomain: 'mitienda', name: 'Mi tienda', role: 'OWNER', canSell: true }],
    };
    renderPanel({ recentSynced: [syncedItem('a')] });

    const synced = screen.getByRole('region', { name: t.sectionSynced });

    expect(within(synced).getByText('Venta #17')).toBeTruthy();
    expect(within(synced).getByText(/2\.500/)).toBeTruthy();
    expect(within(synced).getByText(t.reviewOrderHint)).toBeTruthy();

    const link = within(synced).getByRole('link', { name: t.viewOrder });

    expect(link.getAttribute('href')).toMatch(/\/stores\/mitienda\/orders\/order-a$/);
  });

  it('Sincronizadas: no link when the store is not in the saved session (no subdomain to build it)', () => {
    renderPanel({ recentSynced: [syncedItem('a', { storeId: 'unknown-store' })] });

    expect(screen.queryByRole('link', { name: t.viewOrder })).toBeNull();
  });

  it('Sincronizadas: shift operations are described by kind, with their amount, and have no order link', () => {
    readiness = { ...readiness, stores: [{ id: 's1', subdomain: 'mitienda', name: 'Mi tienda', role: 'OWNER', canSell: true }] };
    renderPanel({
      recentSynced: [
        syncedItem('open', { kind: 'cash-shift-operation', operationKind: 'open', total: null, saleNumber: null, orderId: null }),
        syncedItem('close', { kind: 'cash-shift-operation', operationKind: 'close', total: 5000, saleNumber: null, orderId: null }),
        syncedItem('in', { kind: 'cash-shift-operation', operationKind: 'income', total: 300, saleNumber: null, orderId: null }),
        syncedItem('out', { kind: 'cash-shift-operation', operationKind: 'expense', total: 200, saleNumber: null, orderId: null }),
      ],
    });

    expect(screen.getByText(t.syncedOpen)).toBeTruthy();
    expect(screen.getByText(/^Cierre de turno/)).toBeTruthy();
    expect(screen.getByText(/^Ingreso de caja/)).toBeTruthy();
    expect(screen.getByText(/^Egreso de caja/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: t.viewOrder })).toBeNull();
  });

  it('"N of another user waiting": explained when there are any, absent when not', () => {
    const view = renderPanel({ waitingOtherOwner: 2, orders: [queuedSale('a')] });

    expect(screen.getByText(/2 operaciones de otros usuarios esperando/)).toBeTruthy();

    view.unmount();
    renderPanel({ orders: [queuedSale('a')] });

    expect(screen.queryByText(/de otros? usuarios? esperando/)).toBeNull();
  });
});

describe('OfflineStatusPanel: sign-in banner', () => {
  it('needsLogin: the banner with how many wait and a link to sign in again', () => {
    renderPanel({ needsLogin: true, orders: [queuedSale('a')] });

    expect(screen.getByText(/entrá de nuevo para subir 1 pendiente/)).toBeTruthy();
    expect(screen.getByRole('link', { name: t.signIn }).getAttribute('href')).toMatch(/login/);
  });

  it('needsLogin with items that no longer have a known owner (no cookie): they count as what signing in uploads, not as "of another user" (row 23)', () => {
    renderPanel({ needsLogin: true, waitingOtherOwner: 1 });

    expect(screen.getByText(/entrá de nuevo para subir 1 pendiente/)).toBeTruthy();
    expect(screen.queryByText(/de otros? usuarios? esperando/)).toBeNull();
  });

  it('no needsLogin: no banner', () => {
    renderPanel({ orders: [queuedSale('a')] });

    expect(screen.queryByText(t.signIn)).toBeNull();
  });
});

describe('OfflineStatusPanel: saved data and install', () => {
  it('shows how long ago the data was saved, and when nothing was saved yet says so', () => {
    const view = renderPanel();

    expect(screen.getByText(messages.offline.saved.title)).toBeTruthy();
    expect(screen.getByText(/^Actualizado /)).toBeTruthy();

    view.unmount();
    readiness = { ...readiness, state: 'preparing', savedAt: null };
    renderPanel();

    expect(screen.getByText(t.noSavedData)).toBeTruthy();
  });

  it('"Actualizar" asks the bootstrap to preload now and spins until the done event', async () => {
    const requests: Event[] = [];
    const record = (event: Event) => requests.push(event);

    window.addEventListener(OFFLINE_REFRESH_REQUEST_EVENT, record);
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: t.refresh }));

    expect(requests).toHaveLength(1);
    expect(screen.getByRole('button', { name: t.refreshing })).toBeTruthy();

    act(() => { window.dispatchEvent(new Event(OFFLINE_REFRESH_DONE_EVENT)); });

    await waitFor(() => expect(screen.getByRole('button', { name: t.refresh })).toBeTruthy());
    window.removeEventListener(OFFLINE_REFRESH_REQUEST_EVENT, record);
  });

  it.each(['offline', 'unreachable'] as const)('%s: "Actualizar" is disabled and sends nothing', (connectivity) => {
    const requests: Event[] = [];
    const record = (event: Event) => requests.push(event);

    window.addEventListener(OFFLINE_REFRESH_REQUEST_EVENT, record);
    renderPanel({ connectivity });

    const button = screen.getByRole('button', { name: t.refresh }) as HTMLButtonElement;

    expect(button.disabled).toBe(true);

    fireEvent.click(button);

    expect(requests).toHaveLength(0);
    window.removeEventListener(OFFLINE_REFRESH_REQUEST_EVENT, record);
  });

  it('the install button is in the panel, as a button', () => {
    renderPanel();

    expect(screen.getByTestId('install-button').getAttribute('data-variant')).toBe('button');
  });
});
