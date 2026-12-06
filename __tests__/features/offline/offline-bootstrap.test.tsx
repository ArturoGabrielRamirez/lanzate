/**
 * OfflineBootstrap Tests (what runs without a real browser)
 *
 * The register / worker / owner / actions are replaced by fakes, so this only checks the order and the guards of
 * the bootstrap: in development it only cleans up; in production the "no connection" screen is asked FIRST (it
 * needs no owner, no network-dependent step, no store list), then SET_OWNER, then the pages of the owner. It does
 * not prove a real service worker installs: that is the manual test.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, render, waitFor } from '@/__tests__/helpers/render-with-intl';

const calls: string[] = [];
const sent: unknown[] = [];

const registerServiceWorker = mock(async () => {
  calls.push('register');

  return () => {
    calls.push('stop-updates');
  };
});
const unregisterServiceWorkerAndCaches = mock(async () => {
  calls.push('unregister');
});
const isServiceWorkerSupported = mock(() => true);
const sendServiceWorkerMessage = mock(async (message: unknown) => {
  sent.push(message);

  return {};
});
const getQueueOwnerId = mock(async (): Promise<string | null> => 'owner-1');
const getUserStoresAction = mock(async (_limit?: number): Promise<unknown> => ({
  hasError: false,
  payload: {
    stores: [
      { subdomain: 'mia', role: 'OWNER' },
      { subdomain: 'ajena', role: 'EMPLOYEE' },
    ],
  },
}));

mock.module('@/features/offline/utils/register-service-worker', () => ({
  registerServiceWorker,
  unregisterServiceWorkerAndCaches,
  isServiceWorkerSupported,
}));
mock.module('@/features/offline/utils/send-service-worker-message', () => ({ sendServiceWorkerMessage }));
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId }));
mock.module('@/features/dashboard/actions/get-user-stores.action', () => ({ getUserStoresAction }));

const { OfflineBootstrap } = await import('@/features/offline/components/offline-bootstrap');

const runtimeEnv = process['env'] as Record<string, string | undefined>;
const originalMode = runtimeEnv.NODE_ENV;
const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value });
}

beforeEach(() => {
  calls.length = 0;
  sent.length = 0;
  for (const fake of [registerServiceWorker, unregisterServiceWorkerAndCaches, sendServiceWorkerMessage, getQueueOwnerId, getUserStoresAction]) {
    fake.mockClear();
  }
  isServiceWorkerSupported.mockImplementation(() => true);
  getQueueOwnerId.mockImplementation(async () => 'owner-1');
  runtimeEnv.NODE_ENV = 'production';
  setOnLine(true);
});

afterEach(() => {
  cleanup();
  runtimeEnv.NODE_ENV = originalMode;
  if (originalOnLine) {
    Object.defineProperty(window.navigator, 'onLine', originalOnLine);
  }
});

describe('OfflineBootstrap', () => {
  it('development: only removes the worker and the caches, registers nothing', async () => {
    runtimeEnv.NODE_ENV = 'development';
    render(<OfflineBootstrap />);

    await waitFor(() => expect(unregisterServiceWorkerAndCaches).toHaveBeenCalledTimes(1));
    expect(registerServiceWorker).not.toHaveBeenCalled();
    expect(sent).toEqual([]);
  });

  it('production without service worker support: does nothing', async () => {
    isServiceWorkerSupported.mockImplementation(() => false);
    render(<OfflineBootstrap />);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(registerServiceWorker).not.toHaveBeenCalled();
    expect(sent).toEqual([]);
  });

  it('production, online, with an owner: screen first, then SET_OWNER, then the owner pages (owned stores only)', async () => {
    render(<OfflineBootstrap />);

    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent).toEqual([
      { type: 'PRECACHE_DOCS', urls: ['/es/offline'] },
      { type: 'SET_OWNER', ownerId: 'owner-1', locale: 'es' },
      { type: 'PRECACHE_DOCS', urls: ['/es/dashboard', '/es/stores/mia/operations'] },
    ]);
  });

  it('the screen is requested even when there is no owner (no session): and nothing else is', async () => {
    getQueueOwnerId.mockImplementation(async () => null);
    render(<OfflineBootstrap />);

    await waitFor(() => expect(sent).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(sent).toEqual([{ type: 'PRECACHE_DOCS', urls: ['/es/offline'] }]);
  });

  it('offline: no screen request and no page precache, but the owner is still recorded', async () => {
    setOnLine(false);
    render(<OfflineBootstrap />);

    await waitFor(() => expect(sent).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(sent).toEqual([{ type: 'SET_OWNER', ownerId: 'owner-1', locale: 'es' }]);
    expect(getUserStoresAction).not.toHaveBeenCalled();
  });

  it('the store list failing does not stop the dashboard from being saved', async () => {
    getUserStoresAction.mockImplementation(async () => {
      throw new Error('network');
    });
    render(<OfflineBootstrap />);

    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]).toEqual({ type: 'PRECACHE_DOCS', urls: ['/es/dashboard'] });
  });

  it('unmounting stops the update checks', async () => {
    const { unmount } = render(<OfflineBootstrap />);

    await waitFor(() => expect(sent).toHaveLength(3));
    unmount();

    expect(calls).toContain('stop-updates');
  });
});
