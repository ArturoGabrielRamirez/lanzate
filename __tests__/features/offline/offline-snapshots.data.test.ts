/**
 * offline-snapshots.data Tests
 *
 * The reads and writes of the saved data over the in-memory storage: a record is read only by its owner and with the
 * current schema, the catalog by store is filtered by owner, `clearStoreSnapshots` removes the keys and the catalog of
 * ONE store and checks the epoch between steps (so a sign-out that deleted the database is not undone by the next
 * step), and `clearSnapshotsIfOtherOwner` keeps the person's own records.
 */

import { beforeEach, describe, expect, it } from 'bun:test';

import { createMemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import type { MemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import {
  clearSnapshotsIfOtherOwner,
  clearStoreSnapshots,
  readCatalogByStore,
  readSessionRecord,
  readSnapshot,
  saveCatalogPage,
  saveSessionRecord,
  saveSnapshot,
} from '@/features/offline/data/offline-snapshots.data';
import { OFFLINE_KEYS, OFFLINE_SNAPSHOT_SCHEMA } from '@/features/offline/types/offline-storage.types';
import type { OfflineCatalogProduct, OfflineSessionRecord } from '@/features/offline/types/offline-storage.types';

let storage: MemoryOfflineStorage;

function catalogProduct(storeId: string, productId: string, ownerId: string): OfflineCatalogProduct {
  return {
    storeId,
    productId,
    ownerId,
    savedAt: '2026-12-05T10:00:00.000Z',
    name: productId,
    imageUrl: null,
    isDigital: false,
    trackInventory: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    searchText: productId,
    variants: [],
  };
}

function session(ownerId: string): OfflineSessionRecord {
  return { key: 'session', ownerId, email: 'a@b.c', locale: 'es', stores: [], validatedAt: '2026-12-05T10:00:00.000Z' };
}

async function thrownBy(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }

  return null;
}

beforeEach(() => {
  storage = createMemoryOfflineStorage();
});

describe('saveSnapshot / readSnapshot', () => {
  it('round-trips a value stamped with owner, schema and time', async () => {
    expect(await saveSnapshot('pos:top:s1', 'u1', [{ id: 1 }], storage)).toBe(true);

    const record = await readSnapshot<Array<{ id: number }>>('pos:top:s1', 'u1', storage);

    expect(record).toMatchObject({ key: 'pos:top:s1', ownerId: 'u1', schema: OFFLINE_SNAPSHOT_SCHEMA, value: [{ id: 1 }] });
    expect(Number.isNaN(Date.parse(record?.savedAt ?? ''))).toBe(false);
  });

  it('another owner reads nothing', async () => {
    await saveSnapshot('pos:top:s1', 'u1', [], storage);

    expect(await readSnapshot('pos:top:s1', 'u2', storage)).toBeNull();
  });

  it('a record with another schema is ignored', async () => {
    await storage.putRecord('kv', { key: 'k', ownerId: 'u1', schema: 99, savedAt: 'x', value: 1 });

    expect(await readSnapshot('k', 'u1', storage)).toBeNull();
  });

  it('a missing key is null; a failed write is false', async () => {
    expect(await readSnapshot('missing', 'u1', storage)).toBeNull();

    storage.failWrites(true);

    expect(await saveSnapshot('k', 'u1', 1, storage)).toBe(false);
  });
});

describe('session record and catalog', () => {
  it('saves and reads the session record without filtering by owner', async () => {
    await saveSessionRecord(session('u1'), storage);

    expect((await readSessionRecord(storage))?.ownerId).toBe('u1');
  });

  it('saveCatalogPage with an empty page is true and writes nothing', async () => {
    const before = storage.writes;

    expect(await saveCatalogPage([], storage)).toBe(true);
    expect(storage.writes).toBe(before);
  });

  it('readCatalogByStore returns only the store and only the owner records', async () => {
    await saveCatalogPage([catalogProduct('s1', 'a', 'u1'), catalogProduct('s1', 'b', 'u2'), catalogProduct('s2', 'c', 'u1')], storage);

    expect((await readCatalogByStore('s1', 'u1', storage))?.map((record) => record.productId)).toEqual(['a']);
  });

  it('readCatalogByStore is null when the read fails', async () => {
    storage.getCatalogByStore = async () => null;

    expect(await readCatalogByStore('s1', 'u1', storage)).toBeNull();
  });
});

describe('clearStoreSnapshots', () => {
  async function seedStore(storeId: string) {
    await saveSnapshot(OFFLINE_KEYS.posStoreData(storeId), 'u1', {}, storage);
    await saveSnapshot(OFFLINE_KEYS.posMethods(storeId, 'b1'), 'u1', [], storage);
    await saveSnapshot(OFFLINE_KEYS.posMethods(storeId, 'b2'), 'u1', [], storage);
    await saveSnapshot(OFFLINE_KEYS.posTop(storeId), 'u1', [], storage);
    await saveSnapshot(OFFLINE_KEYS.catalogMeta(storeId), 'u1', {}, storage);
    await saveCatalogPage([catalogProduct(storeId, 'p1', 'u1'), catalogProduct(storeId, 'p2', 'u1')], storage);
  }

  const keys = () => (storage.snapshot('kv') as Array<{ key: string }>).map((record) => record.key).sort();

  it('removes the five kinds of keys and the catalog of that store, and nothing of another store or the global keys', async () => {
    await seedStore('store-a');
    await seedStore('store-b');
    await saveSnapshot(OFFLINE_KEYS.posStores, 'u1', [], storage);
    await saveSnapshot(OFFLINE_KEYS.preloadStatus, 'u1', {}, storage);

    expect(await clearStoreSnapshots('store-a', storage)).toBe(true);

    expect(keys().filter((key) => key.includes('store-a'))).toEqual([]);
    expect(keys().filter((key) => key.includes('store-b'))).toHaveLength(5);
    expect(keys()).toContain('pos:stores');
    expect(keys()).toContain('preload:status');
    expect((storage.snapshot('catalog') as Array<{ storeId: string }>).map((record) => record.storeId)).toEqual(['store-b', 'store-b']);
  });

  it('does not take the keys of another store whose id starts with the same text (s1 / s10)', async () => {
    await seedStore('s1');
    await seedStore('s10');

    expect(await clearStoreSnapshots('s1', storage)).toBe(true);

    expect(keys().filter((key) => key.endsWith(':s1') || key.includes(':s1:'))).toEqual([]);
    expect(keys().filter((key) => key.includes('s10'))).toHaveLength(5);
    expect((storage.snapshot('catalog') as Array<{ storeId: string }>).map((record) => record.storeId)).toEqual(['s10', 's10']);
  });

  it('calls assertCurrent before each step (at least twice)', async () => {
    await seedStore('store-a');

    let calls = 0;

    await clearStoreSnapshots('store-a', storage, () => {
      calls += 1;
    });

    expect(calls).toBeGreaterThanOrEqual(2);
  });

  it('an assertCurrent that throws at the start (a sign-out deleted the database): nothing is touched and the database is not recreated', async () => {
    await seedStore('store-a');
    await storage.deleteDatabase();

    const failure = new Error('epoch changed');
    const thrown = await thrownBy(() =>
      clearStoreSnapshots('store-a', storage, () => {
        throw failure;
      })
    );

    expect(thrown).toBe(failure);
    expect(storage.recreated).toBe(false);
    expect(storage.databaseDeleted).toBe(true);
  });

  it('an assertCurrent that throws between the two steps: the second step (catalog) is not run, so the database is not recreated by it', async () => {
    await seedStore('store-a');

    let calls = 0;
    const thrown = await thrownBy(() =>
      clearStoreSnapshots('store-a', storage, () => {
        calls += 1;

        if (calls === 2) {
          throw new Error('epoch changed');
        }
      })
    );

    expect(thrown).toBeInstanceOf(Error);
    expect((storage.snapshot('catalog') as unknown[]).length).toBe(2);
  });

  it('false when one of the two deletes fails', async () => {
    await seedStore('store-a');
    storage.deleteCatalogByStore = async () => false;

    expect(await clearStoreSnapshots('store-a', storage)).toBe(false);
  });
});

describe('clearSnapshotsIfOtherOwner', () => {
  it('deletes meta, kv and catalog of other owners and keeps the own ones', async () => {
    await saveSessionRecord(session('u2'), storage);
    await saveSnapshot('mine', 'u1', 1, storage);
    await saveSnapshot('theirs', 'u2', 1, storage);
    await saveCatalogPage([catalogProduct('s1', 'mine', 'u1'), catalogProduct('s1', 'theirs', 'u2')], storage);

    expect(await clearSnapshotsIfOtherOwner('u1', storage)).toBe(true);

    expect(storage.snapshot('meta')).toEqual([]);
    expect((storage.snapshot('kv') as Array<{ key: string }>).map((record) => record.key)).toEqual(['mine']);
    expect((storage.snapshot('catalog') as Array<{ productId: string }>).map((record) => record.productId)).toEqual(['mine']);
  });

  it('with only own records it deletes nothing', async () => {
    await saveSessionRecord(session('u1'), storage);
    await saveSnapshot('mine', 'u1', 1, storage);

    await clearSnapshotsIfOtherOwner('u1', storage);

    expect(storage.snapshot('meta')).toHaveLength(1);
    expect(storage.snapshot('kv')).toHaveLength(1);
  });

  it('false when a delete fails, but the other stores are still tried', async () => {
    await saveSnapshot('theirs', 'u2', 1, storage);

    const deleteWhere = storage.deleteWhere;

    storage.deleteWhere = async (store, predicate) => (store === 'meta' ? false : deleteWhere(store, predicate));

    expect(await clearSnapshotsIfOtherOwner('u1', storage)).toBe(false);
    expect(storage.snapshot('kv')).toEqual([]);
  });
});
