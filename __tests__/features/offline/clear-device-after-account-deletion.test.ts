/**
 * clearDeviceAfterAccountDeletion Tests
 *
 * `clearOfflineData` is a fake. Checks that the queue is deleted too (`keepQueue: false`), that the full storage clear
 * runs AFTER it (it reads the `pos:*` keys first) and that a storage that throws does not reject.
 */

import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

function createStorage(): Storage {
  const map = new Map<string, string>();

  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

const realLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const realSession = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
const order: string[] = [];
const clearOfflineData = mock(async (_options?: unknown) => {
  order.push(`offline:${globalThis.localStorage.getItem('keep-until-offline-clear')}`);

  return { keepQueue: false, failedSteps: [] };
});

mock.module('@/features/offline/services/clear-offline-data', () => ({ clearOfflineData }));

const { clearDeviceAfterAccountDeletion } = await import('@/features/offline/services/clear-device-after-account-deletion');

beforeEach(() => {
  order.length = 0;
  clearOfflineData.mockClear();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: createStorage() });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: createStorage() });
});

afterEach(() => {
  for (const [name, original] of [['localStorage', realLocal], ['sessionStorage', realSession]] as const) {
    if (original) Object.defineProperty(globalThis, name, original);
    else delete (globalThis as Record<string, unknown>)[name];
  }
});

describe('clearDeviceAfterAccountDeletion', () => {
  it('deletes the queue too and then empties localStorage and sessionStorage', async () => {
    globalThis.localStorage.setItem('keep-until-offline-clear', 'still-here');
    globalThis.localStorage.setItem('lanzatito_panel_open', 'true');
    globalThis.sessionStorage.setItem('navi_active_store', 's1');

    await clearDeviceAfterAccountDeletion();

    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: false });
    expect(order).toEqual(['offline:still-here']);
    expect(globalThis.localStorage.length).toBe(0);
    expect(globalThis.sessionStorage.length).toBe(0);
  });

  it('does not reject when the storage throws', async () => {
    const spy = spyOn(globalThis.localStorage, 'clear').mockImplementation(() => {
      throw new Error('blocked');
    });
    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      await expect(clearDeviceAfterAccountDeletion()).resolves.toBeUndefined();
      expect(warn).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
      warn.mockRestore();
    }
  });
});
