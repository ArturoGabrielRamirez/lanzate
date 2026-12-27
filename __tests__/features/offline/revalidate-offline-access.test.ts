/**
 * revalidateOfflineAccess Tests
 *
 * The server action and the IndexedDB helpers are fakes; the lifecycle (epoch) is the real one. This checks what is
 * deleted and saved when access changes, that `NOT_AUTHENTICATED` only warns, and the guard that matters most: a
 * sign-out that starts or ends while the action is in flight makes the revalidation write nothing (it would recreate
 * `lanzate_offline` with the data of a person who already left).
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import { REVALIDATE_REQUEST_TIMEOUT_MS } from '@/features/offline/constants/offline.constants';
import { markOfflineClosed, markOfflineClosing } from '@/features/offline/utils/offline-lifecycle';

type Store = { id: string; name: string; canSell: boolean; subdomain?: string };
type SessionRecord = { key: 'session'; ownerId: string; email: string; locale: string; stores: Store[]; validatedAt: string };

const readSessionRecord = mock(async (): Promise<SessionRecord | null> => null);
const saveSessionRecord = mock(async (_record: SessionRecord) => true);
const clearStoreSnapshots = mock(async (_storeId: string, _storage?: unknown, _assertCurrent?: () => void) => true);
const getOfflineSessionAction = mock(
  async (): Promise<{ hasError: boolean; message: string; payload: unknown }> => ({ hasError: false, message: '', payload: null })
);

const sendServiceWorkerMessage = mock(async (_message: unknown, _options?: { shouldSend?: () => boolean }): Promise<unknown> => ({ deleted: 4 }));
const hasServiceWorkerRegistration = mock(async () => true);

mock.module('@/features/offline/utils/send-service-worker-message', () => ({ sendServiceWorkerMessage }));
mock.module('@/features/offline/utils/has-service-worker-registration', () => ({ hasServiceWorkerRegistration }));
mock.module('@/features/offline/data/offline-snapshots.data', () => ({ readSessionRecord, saveSessionRecord, clearStoreSnapshots }));
mock.module('@/features/offline/actions/get-offline-session.action', () => ({ getOfflineSessionAction }));

const { revalidateOfflineAccess } = await import('@/features/offline/services/revalidate-offline-access');

const record = (ownerId: string, stores: Store[]): SessionRecord => ({
  key: 'session',
  ownerId,
  email: 'a@b.c',
  locale: 'es',
  stores,
  validatedAt: 'x',
});
const answer = (ownerId: string, stores: Store[]) => ({
  hasError: false,
  message: '',
  payload: { ownerId, email: 'a@b.c', stores },
});

const onAccessLost = mock((_stores: Array<{ id: string; name: string }>) => {});
const onExpired = mock(() => {});
const onStoresChanged = mock(() => {});
const run = () => revalidateOfflineAccess({ locale: 'es', onAccessLost, onExpired, onStoresChanged });

beforeEach(() => {
  for (const fake of [readSessionRecord, saveSessionRecord, clearStoreSnapshots, getOfflineSessionAction, onAccessLost, onExpired, onStoresChanged, sendServiceWorkerMessage, hasServiceWorkerRegistration]) {
    fake.mockReset();
  }
  readSessionRecord.mockImplementation(async () => null);
  saveSessionRecord.mockImplementation(async () => true);
  clearStoreSnapshots.mockImplementation(async () => true);
  sendServiceWorkerMessage.mockImplementation(async () => ({ deleted: 4 }));
  hasServiceWorkerRegistration.mockImplementation(async () => true);
});

describe('revalidateOfflineAccess', () => {
  it('clears a store that lost canSell, saves the new session and warns with the store name', async () => {
    readSessionRecord.mockImplementation(async () => record('u1', [{ id: 's1', name: 'Kiosco', canSell: true }]));
    getOfflineSessionAction.mockImplementation(async () => answer('u1', [{ id: 's1', name: 'Kiosco', canSell: false }]));

    await run();

    expect(clearStoreSnapshots.mock.calls.map((call) => call[0])).toEqual(['s1']);
    expect(saveSessionRecord).toHaveBeenCalledTimes(1);
    expect(onAccessLost).toHaveBeenCalledWith([{ id: 's1', name: 'Kiosco' }]);
    expect(onStoresChanged).not.toHaveBeenCalled();
  });

  it('asks for a preload when a store appears', async () => {
    readSessionRecord.mockImplementation(async () => record('u1', []));
    getOfflineSessionAction.mockImplementation(async () => answer('u1', [{ id: 's2', name: 'Nueva', canSell: true }]));

    await run();

    expect(onStoresChanged).toHaveBeenCalledTimes(1);
    expect(clearStoreSnapshots).not.toHaveBeenCalled();
  });

  it('does not compare against the record of another person', async () => {
    readSessionRecord.mockImplementation(async () => record('other', [{ id: 's1', name: 'Ajena', canSell: true }]));
    getOfflineSessionAction.mockImplementation(async () => answer('u1', [{ id: 's2', name: 'Mia', canSell: true }]));

    await run();

    expect(clearStoreSnapshots).not.toHaveBeenCalled();
    expect(onAccessLost).not.toHaveBeenCalled();
    expect(saveSessionRecord).toHaveBeenCalledTimes(1);
  });

  it('only warns on NOT_AUTHENTICATED and deletes nothing', async () => {
    readSessionRecord.mockImplementation(async () => record('u1', [{ id: 's1', name: 'Kiosco', canSell: true }]));
    getOfflineSessionAction.mockImplementation(async () => ({ hasError: true, message: AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED, payload: null }));

    await run();

    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(clearStoreSnapshots).not.toHaveBeenCalled();
    expect(saveSessionRecord).not.toHaveBeenCalled();
  });

  it('reports `answered` when the server replied, also with NOT_AUTHENTICATED', async () => {
    getOfflineSessionAction.mockImplementation(async () => answer('u1', []));
    expect(await run()).toBe('answered');

    getOfflineSessionAction.mockImplementation(async () => ({ hasError: true, message: AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED, payload: null }));
    expect(await run()).toBe('answered');
  });

  it('reports `no-response` for any other server error', async () => {
    getOfflineSessionAction.mockImplementation(async () => ({ hasError: true, message: 'boom', payload: null }));

    expect(await run()).toBe('no-response');
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('reports `cut` when a sign-out starts while the action is in flight', async () => {
    getOfflineSessionAction.mockImplementation(async () => {
      markOfflineClosing();
      markOfflineClosed();

      return answer('u1', []);
    });

    expect(await run()).toBe('cut');
  });

  it('writes nothing and does not warn when a sign-out starts while the action is in flight', async () => {
    readSessionRecord.mockImplementation(async () => record('u1', [{ id: 's1', name: 'Kiosco', canSell: true }]));
    getOfflineSessionAction.mockImplementation(async () => {
      markOfflineClosing();
      markOfflineClosed();

      return answer('u1', [{ id: 's1', name: 'Kiosco', canSell: false }]);
    });

    await run();

    expect(clearStoreSnapshots).not.toHaveBeenCalled();
    expect(saveSessionRecord).not.toHaveBeenCalled();
    expect(onAccessLost).not.toHaveBeenCalled();
    expect(onStoresChanged).not.toHaveBeenCalled();
  });

  it('does not warn about an expired session that ended after a sign-out', async () => {
    getOfflineSessionAction.mockImplementation(async () => {
      markOfflineClosing();
      markOfflineClosed();

      return { hasError: true, message: AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED, payload: null };
    });

    await run();

    expect(onExpired).not.toHaveBeenCalled();
  });

  describe('request timeout', () => {
    const realSetTimeout = globalThis.setTimeout;
    const realClearTimeout = globalThis.clearTimeout;
    const timers: Array<{ id: number; fire: () => void; cleared: boolean }> = [];

    beforeEach(() => {
      timers.length = 0;
      globalThis.setTimeout = ((handler: () => void, delay?: number, ...rest: unknown[]) => {
        if (delay === REVALIDATE_REQUEST_TIMEOUT_MS) {
          const timer = { id: 7_000 + timers.length, fire: handler, cleared: false };
          timers.push(timer);

          return timer.id as unknown as ReturnType<typeof setTimeout>;
        }

        return realSetTimeout(handler, delay, ...rest);
      }) as typeof setTimeout;
      globalThis.clearTimeout = ((id?: unknown) => {
        const captured = timers.find((timer) => timer.id === id);

        if (captured) {
          captured.cleared = true;

          return;
        }

        realClearTimeout(id as Parameters<typeof clearTimeout>[0]);
      }) as typeof clearTimeout;
    });

    afterEach(() => {
      globalThis.setTimeout = realSetTimeout;
      globalThis.clearTimeout = realClearTimeout;
    });

    const flush = () => new Promise((resolve) => realSetTimeout(resolve, 5));

    it('an action that never answers gives `no-response` after the limit and writes nothing', async () => {
      readSessionRecord.mockImplementation(async () => record('u1', [{ id: 's1', name: 'Kiosco', canSell: true }]));
      getOfflineSessionAction.mockImplementation(() => new Promise(() => {}));

      const pending = run();
      await flush();
      expect(timers).toHaveLength(1);
      timers[0].fire();

      expect(await pending).toBe('no-response');
      expect(timers[0].cleared).toBe(true);
      expect(clearStoreSnapshots).not.toHaveBeenCalled();
      expect(saveSessionRecord).not.toHaveBeenCalled();
      expect(onAccessLost).not.toHaveBeenCalled();
      expect(onExpired).not.toHaveBeenCalled();
    });

    it('an answer that arrives after the limit is ignored: nothing is written or announced', async () => {
      readSessionRecord.mockImplementation(async () => record('u1', [{ id: 's1', name: 'Kiosco', canSell: true }]));

      let respond: (value: ReturnType<typeof answer>) => void = () => {};
      getOfflineSessionAction.mockImplementation(() => new Promise((resolve) => (respond = resolve as typeof respond)));

      const pending = run();
      await flush();
      timers[0].fire();
      expect(await pending).toBe('no-response');

      respond(answer('u1', [{ id: 's1', name: 'Kiosco', canSell: false }]));
      await flush();

      expect(clearStoreSnapshots).not.toHaveBeenCalled();
      expect(saveSessionRecord).not.toHaveBeenCalled();
      expect(onAccessLost).not.toHaveBeenCalled();
      expect(onStoresChanged).not.toHaveBeenCalled();
    });

    it('an answer before the limit clears the timer', async () => {
      getOfflineSessionAction.mockImplementation(async () => answer('u1', []));

      expect(await run()).toBe('answered');
      expect(timers[0].cleared).toBe(true);
    });
  });

  it('does not save when a sign-out happens between clearing a store and saving', async () => {
    readSessionRecord.mockImplementation(async () => record('u1', [{ id: 's1', name: 'Kiosco', canSell: true }]));
    getOfflineSessionAction.mockImplementation(async () => answer('u1', [{ id: 's1', name: 'Kiosco', canSell: false }]));
    clearStoreSnapshots.mockImplementation(async () => {
      markOfflineClosing();
      markOfflineClosed();

      return true;
    });

    await run();

    expect(saveSessionRecord).not.toHaveBeenCalled();
    expect(onAccessLost).not.toHaveBeenCalled();
  });

  describe('saved pages of a lost store (DELETE_DOCS)', () => {
    const kiosco: Store = { id: 's1', name: 'Kiosco', canSell: true, subdomain: 'kiosco' };
    const other: Store = { id: 's2', name: 'Otra', canSell: true, subdomain: 'otra' };

    it('a store that is gone: asks the worker to delete its four pages before saving the new record, then saves and warns', async () => {
      const order: string[] = [];

      readSessionRecord.mockImplementation(async () => record('u1', [kiosco, other]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', [other]));
      sendServiceWorkerMessage.mockImplementation(async () => {
        order.push('delete');

        return { deleted: 4 };
      });
      saveSessionRecord.mockImplementation(async () => {
        order.push('save');

        return true;
      });

      expect(await run()).toBe('answered');

      expect(order).toEqual(['delete', 'save']);
      expect(sendServiceWorkerMessage).toHaveBeenCalledTimes(1);

      const message = sendServiceWorkerMessage.mock.calls[0][0] as { type: string; urls: string[] };

      expect(message.type).toBe('DELETE_DOCS');
      expect(message.urls.sort()).toEqual(
        ['/es/stores/kiosco', '/es/stores/kiosco/operations', '/en/stores/kiosco', '/en/stores/kiosco/operations'].sort()
      );
      expect(onAccessLost).toHaveBeenCalledWith([{ id: 's1', name: 'Kiosco' }]);
    });

    it('a store that only lost canSell: its data is cleared but no message is sent (it keeps its pages)', async () => {
      readSessionRecord.mockImplementation(async () => record('u1', [kiosco]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', [{ ...kiosco, canSell: false }]));

      expect(await run()).toBe('answered');

      expect(clearStoreSnapshots.mock.calls.map((call) => call[0])).toEqual(['s1']);
      expect(sendServiceWorkerMessage).not.toHaveBeenCalled();
      expect(saveSessionRecord).toHaveBeenCalledTimes(1);
    });

    it('nothing lost: no message', async () => {
      readSessionRecord.mockImplementation(async () => record('u1', [kiosco]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', [kiosco, other]));

      await run();

      expect(sendServiceWorkerMessage).not.toHaveBeenCalled();
    });

    it('a record of another person is not compared: no message', async () => {
      readSessionRecord.mockImplementation(async () => record('other-person', [kiosco]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', [other]));

      await run();

      expect(sendServiceWorkerMessage).not.toHaveBeenCalled();
      expect(saveSessionRecord).toHaveBeenCalledTimes(1);
    });

    it('the worker exists but does not answer (null): `no-response`, record not saved, no warning; the data was already cleared', async () => {
      readSessionRecord.mockImplementation(async () => record('u1', [kiosco, other]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', [other]));
      sendServiceWorkerMessage.mockImplementation(async () => null);
      hasServiceWorkerRegistration.mockImplementation(async () => true);

      expect(await run()).toBe('no-response');

      expect(saveSessionRecord).not.toHaveBeenCalled();
      expect(onAccessLost).not.toHaveBeenCalled();
      expect(onStoresChanged).not.toHaveBeenCalled();
      expect(clearStoreSnapshots.mock.calls.map((call) => call[0])).toEqual(['s1']);
    });

    it('retries on the next run: the old record still has the lost store, so the message is sent again and, once it answers, all is saved', async () => {
      readSessionRecord.mockImplementation(async () => record('u1', [kiosco, other]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', [other]));
      sendServiceWorkerMessage.mockImplementationOnce(async () => null);

      expect(await run()).toBe('no-response');
      expect(saveSessionRecord).not.toHaveBeenCalled();

      expect(await run()).toBe('answered');

      expect(sendServiceWorkerMessage).toHaveBeenCalledTimes(2);
      expect((sendServiceWorkerMessage.mock.calls[1][0] as { type: string }).type).toBe('DELETE_DOCS');
      expect(saveSessionRecord).toHaveBeenCalledTimes(1);
      expect(onAccessLost).toHaveBeenCalledWith([{ id: 's1', name: 'Kiosco' }]);
    });

    it('no worker (null and no registration): goes on, saves the record and warns', async () => {
      readSessionRecord.mockImplementation(async () => record('u1', [kiosco, other]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', [other]));
      sendServiceWorkerMessage.mockImplementation(async () => null);
      hasServiceWorkerRegistration.mockImplementation(async () => false);

      expect(await run()).toBe('answered');

      expect(saveSessionRecord).toHaveBeenCalledTimes(1);
      expect(onAccessLost).toHaveBeenCalledWith([{ id: 's1', name: 'Kiosco' }]);
    });

    it('does not ask whether there is a worker when the message was answered', async () => {
      readSessionRecord.mockImplementation(async () => record('u1', [kiosco]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', []));

      await run();

      expect(hasServiceWorkerRegistration).not.toHaveBeenCalled();
    });

    it('`shouldSend` is false once a sign-out got in the way, true while the epoch is current', async () => {
      let during: boolean | undefined;

      readSessionRecord.mockImplementation(async () => record('u1', [kiosco]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', []));
      sendServiceWorkerMessage.mockImplementation(async (_message, options) => {
        during = options?.shouldSend?.();
        markOfflineClosing();
        markOfflineClosed();

        return { deleted: 4 };
      });

      expect(await run()).toBe('cut');
      expect(during).toBe(true);
      expect(saveSessionRecord).not.toHaveBeenCalled();
      expect(onAccessLost).not.toHaveBeenCalled();
    });

    it('a sign-out while the message is in flight and the worker answers null: `cut` (not `no-response`), nothing saved', async () => {
      let after: boolean | undefined;

      readSessionRecord.mockImplementation(async () => record('u1', [kiosco]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', []));
      sendServiceWorkerMessage.mockImplementation(async (_message, options) => {
        markOfflineClosing();
        markOfflineClosed();
        after = options?.shouldSend?.();

        return null;
      });

      expect(await run()).toBe('cut');
      expect(after).toBe(false);
      expect(saveSessionRecord).not.toHaveBeenCalled();
      expect(onAccessLost).not.toHaveBeenCalled();
    });

    it('a sign-out before the message is sent: shouldSend is false, so the worker is never asked', async () => {
      // The sign-out lands while the data of the lost store is being cleared; the message is then dropped by `shouldSend`.
      let allowed: boolean | undefined;

      readSessionRecord.mockImplementation(async () => record('u1', [kiosco]));
      getOfflineSessionAction.mockImplementation(async () => answer('u1', []));
      clearStoreSnapshots.mockImplementation(async () => true);
      sendServiceWorkerMessage.mockImplementation(async (_message, options) => {
        markOfflineClosing();
        markOfflineClosed();
        allowed = options?.shouldSend?.();

        return null;
      });

      expect(await run()).toBe('cut');
      expect(allowed).toBe(false);
    });
  });
});
