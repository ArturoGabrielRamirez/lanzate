/**
 * catalog-memory Tests (spec 4.6)
 *
 * The saved catalog is read from the device once per store and kept in memory (a search runs on every keystroke):
 * one read per store (and per owner), dropped whenever the catalog is saved or cleared, dropped after the 10 minute TTL,
 * never kept when the read failed, and a read that was already running when the catalog changed does not store its
 * (old) result.
 */

import { beforeEach, describe, expect, it } from 'bun:test';

import { createMemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import type { MemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import { makeCatalogProduct } from '@/__tests__/helpers/offline-catalog-fixtures';
import { CATALOG_MEMORY_TTL_MS } from '@/features/offline/constants/offline.constants';
import { getOfflineCatalog, invalidateOfflineCatalog } from '@/features/offline/data/catalog-memory';
import { clearSnapshotsIfOtherOwner, clearStoreSnapshots, saveCatalogPage } from '@/features/offline/data/offline-snapshots.data';
import { notifyOfflineCatalogChanged } from '@/features/offline/utils/catalog-change-notifier';

let storage: MemoryOfflineStorage;
let reads: number;
let clock: number;
const now = () => clock;

/** The in-memory storage with a counter on the reads of the catalog. */
function countReads(target: MemoryOfflineStorage) {
  const original = target.getCatalogByStore.bind(target);
  target.getCatalogByStore = (async (storeId: string) => {
    reads += 1;

    return original(storeId);
  }) as typeof target.getCatalogByStore;
}

function product(storeId: string, productId: string, ownerId = 'owner-1') {
  return makeCatalogProduct(productId, { storeId, ownerId });
}

beforeEach(() => {
  storage = createMemoryOfflineStorage();
  reads = 0;
  clock = 1_000_000;
  countReads(storage);
  // The module keeps state between tests: start from nothing
  invalidateOfflineCatalog();
});

describe('getOfflineCatalog: one read per store', () => {
  it('reads the device once and then answers from memory', async () => {
    await saveCatalogPage([product('s1', 'p1'), product('s1', 'p2')], storage);

    const first = await getOfflineCatalog('s1', 'owner-1', { storage, now });
    const second = await getOfflineCatalog('s1', 'owner-1', { storage, now });

    expect(first?.map((p) => p.productId).sort()).toEqual(['p1', 'p2']);
    expect(second).toBe(first);
    expect(reads).toBe(1);
  });

  it('keeps one copy per store', async () => {
    await saveCatalogPage([product('s1', 'p1'), product('s2', 'p9')], storage);

    expect((await getOfflineCatalog('s1', 'owner-1', { storage, now }))?.map((p) => p.productId)).toEqual(['p1']);
    expect((await getOfflineCatalog('s2', 'owner-1', { storage, now }))?.map((p) => p.productId)).toEqual(['p9']);
    await getOfflineCatalog('s1', 'owner-1', { storage, now });
    await getOfflineCatalog('s2', 'owner-1', { storage, now });

    expect(reads).toBe(2);
  });

  it('another owner never gets the memory of the first (it reads again, and sees only its own)', async () => {
    await saveCatalogPage([product('s1', 'p1', 'owner-1')], storage);
    await getOfflineCatalog('s1', 'owner-1', { storage, now });

    const other = await getOfflineCatalog('s1', 'owner-2', { storage, now });

    expect(other).toEqual([]);
    expect(reads).toBe(2);
  });

  it('an empty answer (nothing saved) is an empty array, and is kept', async () => {
    expect(await getOfflineCatalog('s1', 'owner-1', { storage, now })).toEqual([]);
    expect(await getOfflineCatalog('s1', 'owner-1', { storage, now })).toEqual([]);
    expect(reads).toBe(1);
  });
});

describe('getOfflineCatalog: invalidation', () => {
  it('saving a catalog page drops the copy of that store only', async () => {
    await saveCatalogPage([product('s1', 'p1'), product('s2', 'p9')], storage);
    await getOfflineCatalog('s1', 'owner-1', { storage, now });
    await getOfflineCatalog('s2', 'owner-1', { storage, now });
    expect(reads).toBe(2);

    await saveCatalogPage([product('s1', 'p2')], storage);

    const s1 = await getOfflineCatalog('s1', 'owner-1', { storage, now });
    await getOfflineCatalog('s2', 'owner-1', { storage, now });

    expect(s1?.map((p) => p.productId).sort()).toEqual(['p1', 'p2']);
    expect(reads).toBe(3);
  });

  it('clearing the snapshots of a store drops its copy', async () => {
    await saveCatalogPage([product('s1', 'p1')], storage);
    await getOfflineCatalog('s1', 'owner-1', { storage, now });

    await clearStoreSnapshots('s1', storage);

    expect(await getOfflineCatalog('s1', 'owner-1', { storage, now })).toEqual([]);
    expect(reads).toBe(2);
  });

  it('clearing what belongs to another owner drops every copy', async () => {
    await saveCatalogPage([product('s1', 'p1', 'owner-1'), product('s2', 'p9', 'owner-1')], storage);
    await getOfflineCatalog('s1', 'owner-1', { storage, now });
    await getOfflineCatalog('s2', 'owner-1', { storage, now });

    await clearSnapshotsIfOtherOwner('owner-2', storage);

    expect(await getOfflineCatalog('s1', 'owner-1', { storage, now })).toEqual([]);
    expect(await getOfflineCatalog('s2', 'owner-1', { storage, now })).toEqual([]);
    expect(reads).toBe(4);
  });

  it('notifyOfflineCatalogChanged(null) (the whole database was cleared) drops every copy', async () => {
    await saveCatalogPage([product('s1', 'p1')], storage);
    await getOfflineCatalog('s1', 'owner-1', { storage, now });

    notifyOfflineCatalogChanged(null);
    await getOfflineCatalog('s1', 'owner-1', { storage, now });

    expect(reads).toBe(2);
  });

  it('a read that was already running when the catalog changed does not store its old result', async () => {
    await saveCatalogPage([product('s1', 'p1')], storage);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const original = storage.getCatalogByStore.bind(storage);
    // `original` is the counting wrapper
    storage.getCatalogByStore = (async (storeId: string) => {
      const records = await original(storeId);
      await gate;

      return records;
    }) as typeof storage.getCatalogByStore;

    const running = getOfflineCatalog('s1', 'owner-1', { storage, now });
    notifyOfflineCatalogChanged('s1');
    release();
    await running;

    // Not kept: the next call reads again
    await getOfflineCatalog('s1', 'owner-1', { storage, now });
    expect(reads).toBe(2);
  });
});

describe('getOfflineCatalog: TTL and failures', () => {
  it('answers from memory just before the TTL and reads again at the TTL (10 minutes)', async () => {
    expect(CATALOG_MEMORY_TTL_MS).toBe(10 * 60 * 1000);
    await saveCatalogPage([product('s1', 'p1')], storage);
    await getOfflineCatalog('s1', 'owner-1', { storage, now });

    clock += CATALOG_MEMORY_TTL_MS - 1;
    await getOfflineCatalog('s1', 'owner-1', { storage, now });
    expect(reads).toBe(1);

    clock += 1;
    await getOfflineCatalog('s1', 'owner-1', { storage, now });
    expect(reads).toBe(2);
  });

  it('a failed read answers null and is never kept', async () => {
    storage.getCatalogByStore = (async () => {
      reads += 1;

      return null;
    }) as typeof storage.getCatalogByStore;

    expect(await getOfflineCatalog('s1', 'owner-1', { storage, now })).toBeNull();
    expect(await getOfflineCatalog('s1', 'owner-1', { storage, now })).toBeNull();
    expect(reads).toBe(2);
  });
});
