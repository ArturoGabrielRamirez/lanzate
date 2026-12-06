/**
 * clearOfflineData Tests, block 3b (order and what it touches)
 *
 * Order: markOfflineClosing -> CLEAR_DOCS -> delete `lanzate_offline` -> `pos:*` of localStorage -> markOfflineClosed,
 * the last one in a `finally`. `lanzate_pos` (the queue of sales) is never touched unless `keepQueue: false`.
 * The worker sender, the database delete and the lifecycle marks are fakes that write to one call log.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

import { OFFLINE_DB_NAME } from '@/features/offline/constants/offline.constants';

const log: string[] = [];

const sendServiceWorkerMessage = mock(async (message: { type: string }, _options?: unknown): Promise<unknown> => {
  log.push(`send:${message.type}`);

  return {};
});
const deleteIndexedDatabase = mock(async (name: string): Promise<boolean> => {
  log.push(`delete:${name}:ls=${localStorage.getItem('pos:lastStore:u1') === null ? 'cleared' : 'present'}`);

  return true;
});
const markOfflineClosing = mock(() => {
  log.push('closing');
});
const markOfflineClosed = mock(() => {
  log.push('closed');
});

mock.module('@/features/offline/utils/send-service-worker-message', () => ({ sendServiceWorkerMessage }));
mock.module('@/features/offline/data/offline-storage.data', () => ({ deleteIndexedDatabase }));
mock.module('@/features/offline/utils/offline-lifecycle', () => ({ markOfflineClosing, markOfflineClosed }));

const { clearOfflineData } = await import('@/features/offline/services/clear-offline-data');

// The test window has `window.localStorage` but no global `localStorage` (the browser has both).
const hadGlobalLocalStorage = 'localStorage' in globalThis;

beforeAll(() => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: window.localStorage });
});

afterAll(() => {
  if (!hadGlobalLocalStorage) {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});

function seedLocalStorage() {
  localStorage.clear();
  localStorage.setItem('pos:lastStore:u1', 's1');
  localStorage.setItem('pos:branch:u1', 'b1');
  localStorage.setItem('theme', 'dark');
  localStorage.setItem('NEXT_LOCALE', 'es');
}

beforeEach(() => {
  log.length = 0;
  sendServiceWorkerMessage.mockClear();
  deleteIndexedDatabase.mockClear();
  markOfflineClosing.mockClear();
  markOfflineClosed.mockClear();
  sendServiceWorkerMessage.mockImplementation(async (message) => {
    log.push(`send:${message.type}`);

    return {};
  });
  deleteIndexedDatabase.mockImplementation(async (name) => {
    log.push(`delete:${name}:ls=${localStorage.getItem('pos:lastStore:u1') === null ? 'cleared' : 'present'}`);

    return true;
  });
  markOfflineClosing.mockImplementation(() => {
    log.push('closing');
  });
  markOfflineClosed.mockImplementation(() => {
    log.push('closed');
  });
  seedLocalStorage();
});

describe('clearOfflineData order and targets', () => {
  it('markOfflineClosing, then CLEAR_DOCS, then the delete of lanzate_offline, and markOfflineClosed last', async () => {
    const result = await clearOfflineData();

    expect(result).toEqual({ keepQueue: true, failedSteps: [] });
    expect(log).toEqual(['closing', 'send:CLEAR_DOCS', `delete:${OFFLINE_DB_NAME}:ls=present`, 'closed']);
  });

  it('removes only the pos:* keys of localStorage', async () => {
    await clearOfflineData();

    expect(localStorage.getItem('pos:lastStore:u1')).toBeNull();
    expect(localStorage.getItem('pos:branch:u1')).toBeNull();
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(localStorage.getItem('NEXT_LOCALE')).toBe('es');
  });

  it('keepQueue (the default) never touches lanzate_pos', async () => {
    await clearOfflineData();
    await clearOfflineData({ keepQueue: true });

    expect(deleteIndexedDatabase.mock.calls.map((call) => call[0])).toEqual([OFFLINE_DB_NAME, OFFLINE_DB_NAME]);
    expect(deleteIndexedDatabase.mock.calls.some((call) => call[0] === 'lanzate_pos')).toBe(false);
  });

  it('keepQueue false (deleted account) deletes the queue too, after lanzate_offline', async () => {
    const result = await clearOfflineData({ keepQueue: false });

    expect(result.keepQueue).toBe(false);
    expect(deleteIndexedDatabase.mock.calls.map((call) => call[0])).toEqual([OFFLINE_DB_NAME, 'lanzate_pos']);
  });

  it('markOfflineClosed runs even when CLEAR_DOCS throws, and the delete still runs', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      sendServiceWorkerMessage.mockImplementation(async () => {
        throw new Error('worker gone');
      });

      const result = await clearOfflineData();

      expect(result.failedSteps).toEqual(['CLEAR_DOCS']);
      expect(deleteIndexedDatabase).toHaveBeenCalledTimes(1);
      expect(markOfflineClosed).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('a delete that throws is a failed step; localStorage is still cleared and markOfflineClosed still runs', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      deleteIndexedDatabase.mockImplementation(async () => {
        throw new Error('idb');
      });

      const result = await clearOfflineData();

      expect(result.failedSteps).toEqual([`DELETE_DB:${OFFLINE_DB_NAME}`]);
      expect(localStorage.getItem('pos:lastStore:u1')).toBeNull();
      expect(log[log.length - 1]).toBe('closed');
    } finally {
      warn.mockRestore();
    }
  });

  it('a delete that answers false (blocked past its limit) is a failed step; the next steps continue', async () => {
    deleteIndexedDatabase.mockImplementation(async () => false);

    const result = await clearOfflineData({ keepQueue: false });

    expect(result.failedSteps).toEqual([`DELETE_DB:${OFFLINE_DB_NAME}`, 'DELETE_DB:lanzate_pos']);
    expect(localStorage.getItem('pos:branch:u1')).toBeNull();
    expect(markOfflineClosed).toHaveBeenCalledTimes(1);
  });

  it('shouldSend false (the person signed in again): nothing is destroyed, but the lifecycle is still closed', async () => {
    const result = await clearOfflineData({ shouldSend: () => false });

    expect(deleteIndexedDatabase).not.toHaveBeenCalled();
    expect(localStorage.getItem('pos:lastStore:u1')).toBe('s1');
    expect(markOfflineClosing).toHaveBeenCalledTimes(1);
    expect(markOfflineClosed).toHaveBeenCalledTimes(1);
    expect(result.keepQueue).toBe(true);
  });

  it('a markOfflineClosing that throws does not stop the clearing', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      markOfflineClosing.mockImplementation(() => {
        throw new Error('channel');
      });

      await clearOfflineData();

      expect(deleteIndexedDatabase).toHaveBeenCalledTimes(1);
      expect(markOfflineClosed).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('a markOfflineClosed that throws does not make clearOfflineData throw', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      markOfflineClosed.mockImplementation(() => {
        throw new Error('channel');
      });

      expect(await clearOfflineData()).toEqual({ keepQueue: true, failedSteps: [] });
    } finally {
      warn.mockRestore();
    }
  });
});
