/**
 * OfflineBootstrap Tests (what runs without a real browser)
 *
 * Everything around the component is a fake (service worker register / messages, the owner, the preload, the
 * persistent-storage request, the server actions), so this checks the ORDER and the GUARDS of the bootstrap:
 * in development it only cleans up; in production the "no connection" screen is asked first, then the owner is
 * resolved, what belongs to someone else is deleted, `SET_OWNER` goes out, persistence is asked and the preload
 * runs. It also checks the `online` listener (registered first, so it works with no owner yet), the retries after a
 * sign-out cut the preload (at most 3, one at a time, timer cleared on unmount) and that nothing runs twice at once.
 * It does not prove a real service worker installs or IndexedDB works: that is the manual test.
 */

import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

import { ConnectivityHarness, setHarnessConnectivity, simulateConnectionBack } from '@/__tests__/helpers/connectivity-harness';
import { cleanup, render, waitFor } from '@/__tests__/helpers/render-with-intl';
import { PRELOAD_MAX_RETRIES, PRELOAD_RETRY_DELAY_MS } from '@/features/offline/constants/offline.constants';
import { DEFAULT_OFFLINE_QUEUE_CONTEXT, OfflineQueueContext } from '@/features/offline/providers/offline-queue-context';
import type { RunOfflinePreloadParams, RunOfflinePreloadResult } from '@/features/offline/services/run-offline-preload';

const log: string[] = [];
const sent: unknown[] = [];

const registerServiceWorker = mock(async () => {
  log.push('register');

  return () => {
    log.push('stop-updates');
  };
});
const unregisterServiceWorkerAndCaches = mock(async () => {
  log.push('unregister');
});
const isServiceWorkerSupported = mock(() => true);
const sendServiceWorkerMessage = mock(async (message: { type: string; urls?: string[] }) => {
  sent.push(message);
  log.push(message.type === 'PRECACHE_DOCS' ? `send:PRECACHE_DOCS:${message.urls?.join(',')}` : `send:${message.type}`);

  return {};
});
const getQueueOwnerId = mock(async (): Promise<string | null> => 'owner-1');
const clearSnapshotsIfOtherOwner = mock(async (ownerId: string) => {
  log.push(`clear-other-owner:${ownerId}`);

  return true;
});
const ensurePersistentStorage = mock(async (ownerId: string, _storage?: unknown) => {
  log.push(`persist:${ownerId}`);

  return { persisted: true, askedAt: 'x' };
});
const runOfflinePreload = mock(async (_params: RunOfflinePreloadParams): Promise<RunOfflinePreloadResult> => {
  log.push('preload');

  return { status: 'done', stores: {} };
});
const indexedDbOfflineStorage = { marker: 'indexeddb-storage' };
const revalidateOfflineAccess = mock(async (_options: unknown): Promise<'answered' | 'no-response' | 'cut'> => {
  log.push('revalidate');

  return 'answered';
});
const getOfflineSessionAction = mock(async () => ({ marker: 'session' }));
const getPosStartupAction = mock(async (_input: unknown) => ({ marker: 'startup' }));
const getPosStoreDataAction = mock(async (_input: unknown) => ({ marker: 'store-data' }));
const getTopProductsAction = mock(async (_storeId: string) => ({ marker: 'top' }));
const getPosOfflineCatalogAction = mock(async (_input: unknown) => ({ marker: 'catalog' }));

mock.module('@/features/offline/utils/register-service-worker', () => ({
  registerServiceWorker,
  unregisterServiceWorkerAndCaches,
  isServiceWorkerSupported,
}));
mock.module('@/features/offline/utils/send-service-worker-message', () => ({ sendServiceWorkerMessage }));
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId }));
mock.module('@/features/offline/data/offline-snapshots.data', () => ({ clearSnapshotsIfOtherOwner }));
mock.module('@/features/offline/data/offline-storage.data', () => ({ indexedDbOfflineStorage }));
mock.module('@/features/offline/services/ensure-persistent-storage', () => ({ ensurePersistentStorage }));
mock.module('@/features/offline/services/revalidate-offline-access', () => ({ revalidateOfflineAccess }));
mock.module('@/features/offline/services/run-offline-preload', () => ({ runOfflinePreload }));
mock.module('@/features/offline/actions/get-offline-session.action', () => ({ getOfflineSessionAction }));
mock.module('@/features/sales/actions/get-pos-startup.action', () => ({ getPosStartupAction }));
mock.module('@/features/sales/actions/get-pos-store-data.action', () => ({ getPosStoreDataAction }));
mock.module('@/features/sales/actions/get-top-products.action', () => ({ getTopProductsAction }));
mock.module('@/features/sales/actions/get-pos-offline-catalog.action', () => ({ getPosOfflineCatalogAction }));

const { OfflineBootstrap } = await import('@/features/offline/components/offline-bootstrap');

const runtimeEnv = process['env'] as Record<string, string | undefined>;
const originalMode = runtimeEnv.NODE_ENV;
const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
const realAddEventListener = window.addEventListener.bind(window);

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value });
}

/** The connection came back: the browser says online and the connectivity provider goes from not-online to `online`. */
function fireOnline() {
  setOnLine(true);
  simulateConnectionBack();
}

/** The bootstrap inside a connectivity provider the test drives (`online` is a status change, not a bare event). */
function renderBootstrap(initial: 'online' | 'offline' = 'online') {
  return render(
    <ConnectivityHarness initial={initial}>
      <OfflineBootstrap />
    </ConnectivityHarness>
  );
}

/** The retry timers the component sets (delay PRELOAD_RETRY_DELAY_MS) are captured, not waited for. */
interface RetryTimer {
  id: number;
  run: () => void;
  cleared: boolean;
}

const retryTimers: RetryTimer[] = [];
let nextTimerId = 9_000;
const setRetryDelays: number[] = [];
let addListenerSpy: ReturnType<typeof spyOn<Window, 'addEventListener'>>;

const calls = () => runOfflinePreload.mock.calls.length;

/** Lets pending promises (and the real timers testing-library uses) go on. */
async function settle() {
  await new Promise((resolve) => realSetTimeout(resolve, 20));
}

beforeEach(() => {
  log.length = 0;
  sent.length = 0;
  retryTimers.length = 0;
  setRetryDelays.length = 0;

  for (const fake of [
    registerServiceWorker,
    unregisterServiceWorkerAndCaches,
    sendServiceWorkerMessage,
    getQueueOwnerId,
    clearSnapshotsIfOtherOwner,
    ensurePersistentStorage,
    runOfflinePreload,
    revalidateOfflineAccess,
    getOfflineSessionAction,
    getPosStartupAction,
    getPosStoreDataAction,
    getTopProductsAction,
    getPosOfflineCatalogAction,
  ]) {
    fake.mockClear();
  }

  isServiceWorkerSupported.mockImplementation(() => true);
  revalidateOfflineAccess.mockImplementation(async () => {
    log.push('revalidate');

    return 'answered';
  });
  getQueueOwnerId.mockImplementation(async () => 'owner-1');
  runOfflinePreload.mockImplementation(async () => {
    log.push('preload');

    return { status: 'done', stores: {} };
  });
  runtimeEnv.NODE_ENV = 'production';
  setOnLine(true);
  window.localStorage.clear();

  // Plain functions, not spies: testing-library's `waitFor` takes a spied `setTimeout` for jest fake timers.
  globalThis.setTimeout = ((handler: () => void, delay?: number, ...rest: unknown[]) => {
    if (delay === PRELOAD_RETRY_DELAY_MS) {
      nextTimerId += 1;
      setRetryDelays.push(delay);
      retryTimers.push({ id: nextTimerId, run: handler, cleared: false });

      return nextTimerId as unknown as ReturnType<typeof setTimeout>;
    }

    return realSetTimeout(handler, delay, ...rest);
  }) as typeof setTimeout;
  globalThis.clearTimeout = ((id?: unknown) => {
    const captured = retryTimers.find((timer) => timer.id === id);

    if (captured) {
      captured.cleared = true;

      return;
    }

    realClearTimeout(id as Parameters<typeof clearTimeout>[0]);
  }) as typeof clearTimeout;
  addListenerSpy = spyOn(window, 'addEventListener').mockImplementation(((type: string, ...rest: unknown[]) => {
    if (type === 'online') {
      log.push('listen-online');
    }

    return (realAddEventListener as (...args: unknown[]) => void)(type, ...rest);
  }) as typeof window.addEventListener);
});

afterEach(() => {
  cleanup();
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
  addListenerSpy.mockRestore();
  runtimeEnv.NODE_ENV = originalMode;

  if (originalOnLine) {
    Object.defineProperty(window.navigator, 'onLine', originalOnLine);
  }
});

describe('OfflineBootstrap startup', () => {
  it('development: only removes the worker and the caches, registers and runs nothing', async () => {
    runtimeEnv.NODE_ENV = 'development';
    renderBootstrap();

    await waitFor(() => expect(unregisterServiceWorkerAndCaches).toHaveBeenCalledTimes(1));
    await settle();

    expect(registerServiceWorker).not.toHaveBeenCalled();
    expect(sent).toEqual([]);
    expect(runOfflinePreload).not.toHaveBeenCalled();
  });

  it('production, online, with an owner: the online listener first, then register, the offline screen, delete of other owners, SET_OWNER, persist, preload (in that order)', async () => {
    renderBootstrap();

    await waitFor(() => expect(calls()).toBe(1));

    expect(log).toEqual([
      'listen-online',
      'register',
      'send:PRECACHE_DOCS:/es/offline',
      'clear-other-owner:owner-1',
      'send:SET_OWNER',
      'revalidate',
      'persist:owner-1',
      'preload',
    ]);
    expect(sent).toEqual([
      { type: 'PRECACHE_DOCS', urls: ['/es/offline'] },
      { type: 'SET_OWNER', ownerId: 'owner-1', locale: 'es' },
    ]);
  });

  it('hands the preload the owner, the locale, the remembered store, the real storage and the session-cookie check', async () => {
    window.localStorage.setItem('pos:lastStore:owner-1', 'store-9');
    renderBootstrap();

    await waitFor(() => expect(calls()).toBe(1));

    const params = runOfflinePreload.mock.calls[0][0];

    expect(params.locale).toBe('es');
    expect(params.expectedOwnerId).toBe('owner-1');
    expect(params.rememberedStoreId).toBe('store-9');
    expect(params.storage as unknown).toBe(indexedDbOfflineStorage);
    expect(ensurePersistentStorage.mock.calls[0][0]).toBe('owner-1');
    expect(ensurePersistentStorage.mock.calls[0][1] as unknown).toBe(indexedDbOfflineStorage);

    // `hasSession` follows the Supabase cookie (no cookie in the test window: no session).
    expect(params.hasSession?.()).toBe(false);
    document.cookie = 'sb-proj-auth-token=abc; path=/';
    expect(params.hasSession?.()).toBe(true);
    document.cookie = 'sb-proj-auth-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  it('the actions it gives the preload are the real server actions (each call goes through)', async () => {
    renderBootstrap();
    await waitFor(() => expect(calls()).toBe(1));

    const { actions } = runOfflinePreload.mock.calls[0][0];

    await actions.getOfflineSession();
    await actions.getPosStartup({ rememberedStoreId: 's1' });
    await actions.getPosStoreData({ storeId: 's1', sections: ['branches'] });
    await actions.getTopProducts('s1');
    await actions.getPosOfflineCatalog({ storeId: 's1', cursor: null, limit: 300 });

    expect(getOfflineSessionAction).toHaveBeenCalledTimes(1);
    expect(getPosStartupAction.mock.calls[0][0]).toEqual({ rememberedStoreId: 's1' });
    expect(getPosStoreDataAction.mock.calls[0][0]).toEqual({ storeId: 's1', sections: ['branches'] });
    expect(getTopProductsAction.mock.calls[0][0]).toBe('s1');
    expect(getPosOfflineCatalogAction.mock.calls[0][0]).toEqual({ storeId: 's1', cursor: null, limit: 300 });
  });

  it('production without service worker support: no register and no offline screen, but the owner and the preload still run', async () => {
    isServiceWorkerSupported.mockImplementation(() => false);
    renderBootstrap();

    await waitFor(() => expect(calls()).toBe(1));

    expect(registerServiceWorker).not.toHaveBeenCalled();
    expect(sent).toEqual([{ type: 'SET_OWNER', ownerId: 'owner-1', locale: 'es' }]);
  });

  it('no owner (no session): the screen is requested and nothing else (no SET_OWNER, no persist, no preload)', async () => {
    getQueueOwnerId.mockImplementation(async () => null);
    renderBootstrap();

    await waitFor(() => expect(sent).toHaveLength(1));
    await settle();

    expect(sent).toEqual([{ type: 'PRECACHE_DOCS', urls: ['/es/offline'] }]);
    expect(clearSnapshotsIfOtherOwner).not.toHaveBeenCalled();
    expect(ensurePersistentStorage).not.toHaveBeenCalled();
    expect(runOfflinePreload).not.toHaveBeenCalled();
  });

  it('offline: no screen request and no preload, but the owner is still recorded for the worker', async () => {
    setOnLine(false);
    renderBootstrap('offline');

    await waitFor(() => expect(sent).toHaveLength(1));
    await settle();

    expect(sent).toEqual([{ type: 'SET_OWNER', ownerId: 'owner-1', locale: 'es' }]);
    expect(runOfflinePreload).not.toHaveBeenCalled();
    expect(ensurePersistentStorage).not.toHaveBeenCalled();
  });

  it('unmounting before the owner is known: no SET_OWNER and no preload', async () => {
    let release: (value: string) => void = () => {};

    getQueueOwnerId.mockImplementation(() => new Promise<string>((resolve) => (release = resolve)));

    const { unmount } = renderBootstrap();

    await waitFor(() => expect(getQueueOwnerId).toHaveBeenCalled());
    unmount();
    release('owner-1');
    await settle();

    expect(sent.some((message) => (message as { type: string }).type === 'SET_OWNER')).toBe(false);
    expect(runOfflinePreload).not.toHaveBeenCalled();
  });

  it('a preload that throws does not break the component, and a later `online` can run it again', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      runOfflinePreload.mockImplementationOnce(async () => {
        throw new Error('boom');
      });
      renderBootstrap();
      await waitFor(() => expect(calls()).toBe(1));
      await settle();

      fireOnline();
      await waitFor(() => expect(calls()).toBe(2));
    } finally {
      warn.mockRestore();
    }
  });
});

describe('OfflineBootstrap online event', () => {
  it('registered even when the owner could not be worked out; once the owner is known, `online` runs the preload', async () => {
    getQueueOwnerId.mockImplementation(async () => null);
    renderBootstrap();
    await settle();

    expect(runOfflinePreload).not.toHaveBeenCalled();
    expect(log.indexOf('listen-online')).toBeGreaterThanOrEqual(0);
    expect(log.indexOf('listen-online')).toBeLessThan(log.indexOf('register'));

    getQueueOwnerId.mockImplementation(async () => 'owner-1');
    fireOnline();

    await waitFor(() => expect(calls()).toBe(1));
    expect(runOfflinePreload.mock.calls[0][0].expectedOwnerId).toBe('owner-1');
    expect(sent.some((message) => (message as { type: string }).type === 'SET_OWNER')).toBe(true);
  });

  it('the first mount was offline: the connection coming back runs the preload', async () => {
    setOnLine(false);
    renderBootstrap('offline');
    await settle();

    expect(runOfflinePreload).not.toHaveBeenCalled();

    fireOnline();

    await waitFor(() => expect(calls()).toBe(1));
  });

  it('an `online` while a preload is running does not start a second one', async () => {
    let finish: (result: RunOfflinePreloadResult) => void = () => {};

    runOfflinePreload.mockImplementation(() => new Promise<RunOfflinePreloadResult>((resolve) => (finish = resolve)));
    renderBootstrap();
    await waitFor(() => expect(calls()).toBe(1));

    fireOnline();
    fireOnline();
    await settle();
    expect(calls()).toBe(1);

    finish({ status: 'done', stores: {} });
    await settle();
    fireOnline();
    await waitFor(() => expect(calls()).toBe(2));
  });

  it('`online` resolves the owner again each time it is needed but sets the owner up only once while it works', async () => {
    renderBootstrap();
    await waitFor(() => expect(calls()).toBe(1));
    await settle();

    fireOnline();
    await waitFor(() => expect(calls()).toBe(2));

    expect(getQueueOwnerId).toHaveBeenCalledTimes(1);
    expect(sent.filter((message) => (message as { type: string }).type === 'SET_OWNER')).toHaveLength(1);
    expect(ensurePersistentStorage).toHaveBeenCalledTimes(2);
  });
});

describe('OfflineBootstrap retries after the preload is cut', () => {
  it.each([
    ['skipped: closing', { status: 'skipped', reason: 'closing' } as RunOfflinePreloadResult],
    ['aborted', { status: 'aborted' } as RunOfflinePreloadResult],
  ])('%s: tries again after PRELOAD_RETRY_DELAY_MS, resolving the owner again', async (_name, result) => {
    runOfflinePreload.mockImplementationOnce(async () => result);
    renderBootstrap();
    await waitFor(() => expect(retryTimers).toHaveLength(1));

    expect(calls()).toBe(1);
    expect(setRetryDelays).toEqual([PRELOAD_RETRY_DELAY_MS]);

    retryTimers[0].run();
    await waitFor(() => expect(calls()).toBe(2));

    // The retry resolved the owner again (a sign-in with another account must not reuse the old one).
    expect(getQueueOwnerId).toHaveBeenCalledTimes(2);
  });

  it('a retry that finds no owner (the person signed out) stops there', async () => {
    runOfflinePreload.mockImplementationOnce(async () => ({ status: 'aborted' }));
    renderBootstrap();
    await waitFor(() => expect(retryTimers).toHaveLength(1));

    getQueueOwnerId.mockImplementation(async () => null);
    retryTimers[0].run();
    await settle();

    expect(calls()).toBe(1);
    expect(retryTimers).toHaveLength(1);
  });

  it('at most PRELOAD_MAX_RETRIES retries, one timer at a time', async () => {
    runOfflinePreload.mockImplementation(async () => ({ status: 'aborted' }));
    renderBootstrap();
    await waitFor(() => expect(retryTimers).toHaveLength(1));

    for (let attempt = 1; attempt <= PRELOAD_MAX_RETRIES; attempt += 1) {
      expect(retryTimers).toHaveLength(attempt);
      retryTimers[attempt - 1].run();
      await waitFor(() => expect(calls()).toBe(attempt + 1));
      await settle();
    }

    // The last retry was cut too: no fourth timer.
    expect(retryTimers).toHaveLength(PRELOAD_MAX_RETRIES);
    expect(calls()).toBe(PRELOAD_MAX_RETRIES + 1);
  });

  it('two cuts in a row do not stack timers (a pending retry blocks another one)', async () => {
    const finish: Array<(result: RunOfflinePreloadResult) => void> = [];

    runOfflinePreload.mockImplementation(() => new Promise<RunOfflinePreloadResult>((resolve) => finish.push(resolve)));
    renderBootstrap();
    await waitFor(() => expect(calls()).toBe(1));

    finish[0]({ status: 'aborted' });
    await waitFor(() => expect(retryTimers).toHaveLength(1));

    // `online` while the retry timer is pending: a run starts, is cut, and does not add a second timer.
    fireOnline();
    await waitFor(() => expect(calls()).toBe(2));
    finish[1]({ status: 'skipped', reason: 'closing' });
    await settle();

    expect(retryTimers).toHaveLength(1);
  });

  it.each([
    ['done', { status: 'done', stores: {} } as RunOfflinePreloadResult],
    ['fresh', { status: 'skipped', reason: 'fresh' } as RunOfflinePreloadResult],
    ['locked', { status: 'skipped', reason: 'locked' } as RunOfflinePreloadResult],
    ['failed (network)', { status: 'failed', reason: 'no-response' } as RunOfflinePreloadResult],
    ['failed (storage)', { status: 'failed', reason: 'storage' } as RunOfflinePreloadResult],
    ['failed (not-authenticated)', { status: 'failed', reason: 'not-authenticated' } as RunOfflinePreloadResult],
  ])('%s does not schedule a retry (it waits for `online` or the next mount)', async (_name, result) => {
    runOfflinePreload.mockImplementation(async () => result);
    renderBootstrap();
    await waitFor(() => expect(calls()).toBe(1));
    await settle();

    expect(retryTimers).toHaveLength(0);
  });

  it('unmounting clears the pending retry timer and the retry never runs', async () => {
    runOfflinePreload.mockImplementation(async () => ({ status: 'aborted' }));

    const { unmount } = renderBootstrap();

    await waitFor(() => expect(retryTimers).toHaveLength(1));
    unmount();

    expect(retryTimers[0].cleared).toBe(true);

    retryTimers[0].run();
    await settle();

    expect(calls()).toBe(1);
  });

  it('unmounting removes the online listener and stops the update checks; a later `online` does nothing', async () => {
    const removeSpy = spyOn(window, 'removeEventListener');

    try {
      const { unmount } = renderBootstrap();

      await waitFor(() => expect(calls()).toBe(1));
      unmount();

      expect(removeSpy.mock.calls.some((call) => call[0] === 'online')).toBe(true);
      expect(log).toContain('stop-updates');

      fireOnline();
      await settle();
      expect(calls()).toBe(1);
    } finally {
      removeSpy.mockRestore();
    }
  });
});

describe('OfflineBootstrap revalidation', () => {
  const fireFocus = () => {
    window.dispatchEvent(new window.Event('focus'));
  };

  it('a revalidation that got no server answer does not start the throttle: the next focus revalidates again', async () => {
    revalidateOfflineAccess.mockImplementation(async () => 'no-response');
    renderBootstrap();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1));
    await settle();

    fireFocus();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(2));
  });

  it('a rejected revalidation does not start the throttle either', async () => {
    revalidateOfflineAccess.mockImplementation(async () => {
      throw new Error('network');
    });
    const warn = spyOn(console, 'warn').mockImplementation(() => {});
    renderBootstrap();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1));
    await settle();

    fireFocus();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(2));
    warn.mockRestore();
  });

  it('an answered revalidation throttles focus (only the preload runs) but `online` ignores the throttle', async () => {
    renderBootstrap();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1));
    await settle();

    fireFocus();
    await settle();
    expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1);

    fireOnline();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(2));
  });

  it('focus and visibilitychange firing together share one revalidation and preload', async () => {
    let release: (value: 'answered') => void = () => {};
    revalidateOfflineAccess.mockImplementation(() => new Promise((resolve) => { release = resolve }));
    renderBootstrap();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1));

    fireFocus();
    document.dispatchEvent(new window.Event('visibilitychange'));
    await settle();
    expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1);
    expect(calls()).toBe(0);

    release('answered');
    await waitFor(() => expect(calls()).toBe(1));
    await settle();
    expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1);
    expect(calls()).toBe(1);
  });

  it('a run that got no answer (the request timed out) does not stop a later `online` from revalidating', async () => {
    let timeOut: (value: 'no-response') => void = () => {};
    revalidateOfflineAccess.mockImplementationOnce(() => new Promise((resolve) => { timeOut = resolve }));
    renderBootstrap();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1));

    fireOnline();
    await settle();
    expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1);

    timeOut('no-response');
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(2));
  });

  it('a burst of `online` events during a run produces ONE extra revalidation', async () => {
    let release: (value: 'answered') => void = () => {};
    revalidateOfflineAccess.mockImplementationOnce(() => new Promise((resolve) => { release = resolve }));
    renderBootstrap();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1));

    fireOnline();
    fireOnline();
    fireOnline();
    await settle();

    release('answered');
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(2));
    await settle();

    expect(revalidateOfflineAccess).toHaveBeenCalledTimes(2);
  });

  it('unmounting with a run in flight: no toast, no preload and no pending `online` pass afterwards', async () => {
    const { toast } = await import('sonner');
    const error = spyOn(toast, 'error').mockImplementation((() => '') as typeof toast.error);
    let release: (value: 'answered') => void = () => {};
    let options: { onExpired: () => void; onAccessLost: (stores: Array<{ id: string; name: string }>) => void } | null = null;
    revalidateOfflineAccess.mockImplementationOnce((received: unknown) => {
      options = received as NonNullable<typeof options>;

      return new Promise((resolve) => { release = resolve });
    });
    const { unmount } = renderBootstrap();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1));

    fireOnline();
    unmount();

    options!.onExpired();
    options!.onAccessLost([{ id: 's1', name: 'Kiosco' }]);
    release('answered');
    await settle();

    expect(error).not.toHaveBeenCalled();
    expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1);
    expect(calls()).toBe(0);
    error.mockRestore();
  });

  it('the expired-session notice shows once per mount', async () => {
    const { toast } = await import('sonner');
    const error = spyOn(toast, 'error').mockImplementation((() => '') as typeof toast.error);
    revalidateOfflineAccess.mockImplementation(async (options: unknown) => {
      (options as { onExpired: () => void }).onExpired();

      return 'answered';
    });
    renderBootstrap();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1));
    await settle();

    fireOnline();
    await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(2));
    await settle();

    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});

describe('OfflineBootstrap and the connectivity provider (stage 7)', () => {
  it('a bare `online` window event does nothing: only the provider going back to `online` revalidates and preloads', async () => {
    renderBootstrap();
    await waitFor(() => expect(calls()).toBe(1));
    await settle();

    window.dispatchEvent(new window.Event('online'));
    await settle();

    expect(calls()).toBe(1);
    expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1);
  });

  it('`unreachable` -> `online` also counts as the connection coming back', async () => {
    renderBootstrap();
    await waitFor(() => expect(calls()).toBe(1));
    await settle();

    setHarnessConnectivity('unreachable');
    await settle();
    expect(calls()).toBe(1);

    setHarnessConnectivity('online');
    await waitFor(() => expect(calls()).toBe(2));
    expect(revalidateOfflineAccess).toHaveBeenCalledTimes(2);
  });

  it('`online` -> `offline` does not revalidate or preload', async () => {
    renderBootstrap();
    await waitFor(() => expect(calls()).toBe(1));
    await settle();

    setOnLine(false);
    setHarnessConnectivity('offline');
    await settle();

    expect(calls()).toBe(1);
    expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1);
  });

  describe('needsLogin mark', () => {
    const markNeedsLogin = mock(() => undefined);
    const clearNeedsLogin = mock(() => undefined);

    function renderWithQueue() {
      return render(
        <ConnectivityHarness>
          <OfflineQueueContext.Provider value={{ ...DEFAULT_OFFLINE_QUEUE_CONTEXT, markNeedsLogin, clearNeedsLogin }}>
            <OfflineBootstrap />
          </OfflineQueueContext.Provider>
        </ConnectivityHarness>
      );
    }

    beforeEach(() => {
      markNeedsLogin.mockClear();
      clearNeedsLogin.mockClear();
    });

    it('NOT_AUTHENTICATED in the revalidation (onExpired) marks needsLogin and does not clear it', async () => {
      const { toast } = await import('sonner');
      const error = spyOn(toast, 'error').mockImplementation((() => '') as typeof toast.error);

      revalidateOfflineAccess.mockImplementation(async (options: unknown) => {
        (options as { onExpired: () => void }).onExpired();

        return 'answered';
      });
      renderWithQueue();
      await waitFor(() => expect(markNeedsLogin).toHaveBeenCalledTimes(1));
      await settle();

      expect(clearNeedsLogin).not.toHaveBeenCalled();
      error.mockRestore();
    });

    it('marks every time (the toast shows once per mount, the mark does not)', async () => {
      const { toast } = await import('sonner');
      const error = spyOn(toast, 'error').mockImplementation((() => '') as typeof toast.error);

      revalidateOfflineAccess.mockImplementation(async (options: unknown) => {
        (options as { onExpired: () => void }).onExpired();

        return 'answered';
      });
      renderWithQueue();
      await waitFor(() => expect(markNeedsLogin).toHaveBeenCalledTimes(1));
      await settle();

      fireOnline();
      await waitFor(() => expect(markNeedsLogin).toHaveBeenCalledTimes(2));
      expect(error).toHaveBeenCalledTimes(1);
      error.mockRestore();
    });

    it('an answered revalidation without expiry clears the mark (the session is back)', async () => {
      renderWithQueue();
      await waitFor(() => expect(clearNeedsLogin).toHaveBeenCalledTimes(1));

      expect(markNeedsLogin).not.toHaveBeenCalled();
    });

    it('a revalidation that got no answer or was cut does not clear the mark', async () => {
      revalidateOfflineAccess.mockImplementation(async () => 'no-response');
      renderWithQueue();
      await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(1));
      await settle();

      revalidateOfflineAccess.mockImplementation(async () => 'cut');
      fireOnline();
      await waitFor(() => expect(revalidateOfflineAccess).toHaveBeenCalledTimes(2));
      await settle();

      expect(clearNeedsLogin).not.toHaveBeenCalled();
    });
  });
});
