/**
 * ensurePersistentStorage Tests
 *
 * `navigator.storage.persist()` is asked once per person: the answer is saved (`storage:persist`) and, when it
 * exists, nothing is asked again (Firefox shows a prompt). A failure leaves no record so the next start asks again.
 */

import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

import { createMemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import type { MemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import { saveSnapshot } from '@/features/offline/data/offline-snapshots.data';
import { ensurePersistentStorage } from '@/features/offline/services/ensure-persistent-storage';
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types';
import type { OfflineSnapshotRecord, OfflineStoragePersistence } from '@/features/offline/types/offline-storage.types';

let storage: MemoryOfflineStorage;
const at = () => new Date('2026-12-05T12:00:00.000Z');

function saved() {
  return (storage.snapshot('kv') as Array<OfflineSnapshotRecord<OfflineStoragePersistence>>).find((record) => record.key === OFFLINE_KEYS.storagePersist);
}

beforeEach(() => {
  storage = createMemoryOfflineStorage();
});

describe('ensurePersistentStorage', () => {
  it('asks once, saves the answer with the time, and does not ask again on the next start', async () => {
    const persist = mock(async () => true);
    const persisted = mock(async () => false);
    const manager = { persist, persisted };

    expect(await ensurePersistentStorage('u1', storage, manager, at)).toEqual({ persisted: true, askedAt: '2026-12-05T12:00:00.000Z' });
    expect(saved()?.value).toEqual({ persisted: true, askedAt: '2026-12-05T12:00:00.000Z' });
    expect(saved()?.ownerId).toBe('u1');

    expect(await ensurePersistentStorage('u1', storage, manager, at)).toEqual({ persisted: true, askedAt: '2026-12-05T12:00:00.000Z' });
    expect(await ensurePersistentStorage('u1', storage, manager, at)).not.toBeNull();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(persisted).toHaveBeenCalledTimes(1);
  });

  it('a refusal ("false") is also remembered, and not asked again', async () => {
    const persist = mock(async () => false);

    await ensurePersistentStorage('u1', storage, { persist }, at);
    const second = await ensurePersistentStorage('u1', storage, { persist }, at);

    expect(second?.persisted).toBe(false);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('already persisted (persisted() true): persist() is not called, the answer is saved as true', async () => {
    const persist = mock(async () => false);

    expect(await ensurePersistentStorage('u1', storage, { persist, persisted: async () => true }, at)).toMatchObject({ persisted: true });
    expect(persist).not.toHaveBeenCalled();
  });

  it('a browser without persist(): saved as not persisted, nothing thrown', async () => {
    expect(await ensurePersistentStorage('u1', storage, {}, at)).toMatchObject({ persisted: false });
    expect(await ensurePersistentStorage('u1', storage, undefined, at)).toMatchObject({ persisted: false });
  });

  it('the answer of another person is not reused (asked again for the new owner)', async () => {
    const persist = mock(async () => true);

    await saveSnapshot(OFFLINE_KEYS.storagePersist, 'u1', { persisted: false, askedAt: 'x' }, storage);

    expect(await ensurePersistentStorage('u2', storage, { persist }, at)).toMatchObject({ persisted: true });
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('a persist() that throws: null with a warning, no record, so the next start asks again', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const persist = mock(async (): Promise<boolean> => {
        throw new Error('NotAllowedError');
      });

      expect(await ensurePersistentStorage('u1', storage, { persist }, at)).toBeNull();
      expect(saved()).toBeUndefined();
      expect(warn).toHaveBeenCalled();

      persist.mockImplementation(async () => true);

      expect(await ensurePersistentStorage('u1', storage, { persist }, at)).toMatchObject({ persisted: true });
    } finally {
      warn.mockRestore();
    }
  });
});
