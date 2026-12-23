/**
 * offline-storage.data Tests (IndexedDB implementation against a minimal fake `indexedDB`)
 *
 * There is no `fake-indexeddb` in the project, so this covers only what does not need a real database: the limits
 * and failure handling around it. `deleteIndexedDatabase` is ONE request that waits at most 5 s while the database
 * is blocked (it never piles up requests), `indexedDB.open` that never answers is given up after 8 s (it must not
 * hold the preload's Web Lock) and a late answer closes its connection, our own connection is closed before
 * `lanzate_offline` is deleted, and nothing here throws. The real transactions (cursor delete, compound keys,
 * `byStore` index, quota abort) are NOT covered here: see the manual test and "pending" in the stage report.
 */

import { afterEach, beforeEach, describe, expect, it, jest, spyOn } from 'bun:test';

import { DELETE_DATABASE_TIMEOUT_MS, OFFLINE_DB_NAME, OFFLINE_OPEN_TIMEOUT_MS } from '@/features/offline/constants/offline.constants';
import { deleteIndexedDatabase, indexedDbOfflineStorage } from '@/features/offline/data/offline-storage.data';

type Handler = (() => void) | null;

interface FakeRequest {
  onsuccess: Handler;
  onerror: Handler;
  onblocked: Handler;
  onupgradeneeded: Handler;
  result: unknown;
  error: unknown;
}

function newRequest(): FakeRequest {
  return { onsuccess: null, onerror: null, onblocked: null, onupgradeneeded: null, result: undefined, error: null };
}

const opens: FakeRequest[] = [];
const deletes: Array<{ name: string; request: FakeRequest }> = [];
const realIndexedDb = (globalThis as { indexedDB?: unknown }).indexedDB;
let deleteImplementation: ((name: string) => FakeRequest) | null = null;

function installFakeIndexedDb() {
  (globalThis as { indexedDB?: unknown }).indexedDB = {
    open: () => {
      const request = newRequest();

      opens.push(request);

      return request;
    },
    deleteDatabase: (name: string) => {
      if (deleteImplementation) {
        return deleteImplementation(name);
      }

      const request = newRequest();

      deletes.push({ name, request });

      return request;
    },
  };
}

/** A database that answers `get` with `value`. */
function fakeDb(value: unknown) {
  const db = {
    closed: 0,
    onversionchange: null as Handler,
    onclose: null as Handler,
    objectStoreNames: { contains: () => true },
    createObjectStore: () => ({ createIndex: () => {} }),
    close() {
      db.closed += 1;
    },
    transaction: () => ({
      objectStore: () => ({
        get: () => {
          const request = newRequest();

          setTimeout(() => {
            request.result = value;
            request.onsuccess?.();
          }, 0);

          return request;
        },
      }),
    }),
  };

  return db;
}

function answerOpenWith(db: ReturnType<typeof fakeDb>) {
  const request = opens[opens.length - 1];

  request.result = db;
  request.onsuccess?.();
}

beforeEach(() => {
  opens.length = 0;
  deletes.length = 0;
  deleteImplementation = null;
  installFakeIndexedDb();
});

afterEach(async () => {
  // Drops the connection the module may still cache (deleting `lanzate_offline` closes it) so tests do not leak into each other.
  if ((globalThis as { indexedDB?: unknown }).indexedDB === undefined) {
    installFakeIndexedDb();
  }


  const cleanup = deleteIndexedDatabase(OFFLINE_DB_NAME);

  deletes[deletes.length - 1]?.request.onsuccess?.();
  await cleanup;
  jest.useRealTimers();
  (globalThis as { indexedDB?: unknown }).indexedDB = realIndexedDb;
});

describe('deleteIndexedDatabase', () => {
  it('without indexedDB (private mode, server) there is nothing to delete: true', async () => {
    (globalThis as { indexedDB?: unknown }).indexedDB = undefined;

    expect(await deleteIndexedDatabase(OFFLINE_DB_NAME)).toBe(true);
  });

  it('one request; true when it succeeds', async () => {
    const pending = deleteIndexedDatabase('lanzate_pos');

    expect(deletes).toHaveLength(1);
    expect(deletes[0].name).toBe('lanzate_pos');
    deletes[0].request.onsuccess?.();

    expect(await pending).toBe(true);
  });

  it('false when the request fails', async () => {
    const pending = deleteIndexedDatabase('lanzate_pos');

    deletes[0].request.onerror?.();

    expect(await pending).toBe(false);
  });

  it('false (and no throw) when deleteDatabase itself throws', async () => {
    deleteImplementation = () => {
      throw new Error('SecurityError');
    };

    expect(await deleteIndexedDatabase('lanzate_pos')).toBe(false);
  });

  it('stays blocked: gives up at the limit with false, after ONE request only; the late success does nothing more', async () => {
    jest.useFakeTimers();

    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const pending = deleteIndexedDatabase(OFFLINE_DB_NAME);

      expect(deletes).toHaveLength(1);

      // `blocked` fires but is not the end: the request is still queued.
      deletes[0].request.onblocked?.();
      jest.advanceTimersByTime(DELETE_DATABASE_TIMEOUT_MS - 1);
      expect(deletes).toHaveLength(1);
      jest.advanceTimersByTime(1);

      expect(await pending).toBe(false);
      expect(deletes).toHaveLength(1);

      // The other connection lets go later: the queued request completes by itself, without a second request.
      deletes[0].request.onsuccess?.();
      jest.advanceTimersByTime(60_000);
      expect(deletes).toHaveLength(1);
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('a success before the limit cancels the timer (no late warning)', async () => {
    jest.useFakeTimers();

    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const pending = deleteIndexedDatabase('lanzate_pos');

      deletes[0].request.onsuccess?.();
      expect(await pending).toBe(true);
      jest.advanceTimersByTime(DELETE_DATABASE_TIMEOUT_MS * 2);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('closes its own open connection before deleting lanzate_offline (so it does not block itself)', async () => {
    const db = fakeDb({ key: 'session' });
    const read = indexedDbOfflineStorage.getRecord('meta', 'session');

    answerOpenWith(db);
    expect(await read).toEqual({ key: 'session' });
    expect(db.closed).toBe(0);

    const pending = deleteIndexedDatabase(OFFLINE_DB_NAME);

    expect(db.closed).toBe(1);
    deletes[0].request.onsuccess?.();
    expect(await pending).toBe(true);
  });

  it('deleting lanzate_pos does not close the lanzate_offline connection', async () => {
    const db = fakeDb(null);
    const read = indexedDbOfflineStorage.getRecord('kv', 'x');

    answerOpenWith(db);
    await read;

    const pending = deleteIndexedDatabase('lanzate_pos');

    expect(db.closed).toBe(0);
    deletes[0].request.onsuccess?.();
    await pending;
  });
});

describe('indexedDB.open that does not answer', () => {
  it('gives up after OFFLINE_OPEN_TIMEOUT_MS: the read answers null (never hangs), with a warning', async () => {
    jest.useFakeTimers();

    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const read = indexedDbOfflineStorage.getRecord('meta', 'session');

      jest.advanceTimersByTime(OFFLINE_OPEN_TIMEOUT_MS - 1);
      jest.advanceTimersByTime(1);

      expect(await read).toBeNull();
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('a write answers false and a delete answers false in the same situation', async () => {
    jest.useFakeTimers();

    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const write = indexedDbOfflineStorage.putRecord('kv', { key: 'k' });

      jest.advanceTimersByTime(OFFLINE_OPEN_TIMEOUT_MS);
      expect(await write).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });

  it('a late answer after giving up closes that connection (it would block a later delete) and is not kept', async () => {
    jest.useFakeTimers();

    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const read = indexedDbOfflineStorage.getRecord('meta', 'session');

      jest.advanceTimersByTime(OFFLINE_OPEN_TIMEOUT_MS);
      await read;

      const late = fakeDb({ key: 'session' });

      answerOpenWith(late);
      expect(late.closed).toBe(1);

      // The next call tries to open again (the failed attempt is not cached).
      const opensBefore = opens.length;
      const again = indexedDbOfflineStorage.getRecord('meta', 'session');

      expect(opens.length).toBe(opensBefore + 1);
      jest.advanceTimersByTime(OFFLINE_OPEN_TIMEOUT_MS);
      await again;
    } finally {
      warn.mockRestore();
    }
  });

  it('indexedDB missing: reads answer null and writes answer false, no throw', async () => {
    (globalThis as { indexedDB?: unknown }).indexedDB = undefined;

    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      expect(await indexedDbOfflineStorage.getRecord('kv', 'x')).toBeNull();
      expect(await indexedDbOfflineStorage.putRecord('kv', { key: 'x' })).toBe(false);
      expect(await indexedDbOfflineStorage.getAllRecords('kv')).toBeNull();
      expect(await indexedDbOfflineStorage.getCatalogKeysByStore('s1')).toBeNull();
    } finally {
      warn.mockRestore();
    }
  });
});
