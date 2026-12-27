/**
 * read-pos-snapshots / write-pos-snapshots Tests (spec 4.6)
 *
 * Writes "on the way": a good answer is saved only if the offline epoch did not change since it was captured (a
 * sign-out started or ended meanwhile), never without an owner, and a partial answer (no branches or no settings) is not
 * a copy. Reads: only what belongs to the owner, in the shape of the server's answer, never throwing.
 */

import { beforeEach, describe, expect, it } from 'bun:test';

import { createMemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import type { MemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import { makeBranch, makeStore, makeStoreData } from '@/__tests__/helpers/pos-startup-fixtures';
import { saveSnapshot } from '@/features/offline/data/offline-snapshots.data';
import {
  readPosMethodsSnapshot,
  readPosStartupSnapshot,
  readPosStoreDataSnapshot,
  readPosTopSnapshot,
} from '@/features/offline/services/read-pos-snapshots';
import {
  savePosMethodsSnapshot,
  savePosStartupSnapshot,
  savePosStoreDataSnapshot,
  savePosTopSnapshot,
} from '@/features/offline/services/write-pos-snapshots';
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types';
import { captureOfflineEpoch, markOfflineClosed, markOfflineClosing } from '@/features/offline/utils/offline-lifecycle';
import type { PosTopProduct } from '@/features/sales/types/pos.types';
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';

let storage: MemoryOfflineStorage;

const STORE_A = makeStore('store-a');
const STORE_B = makeStore('store-b');
const ROWS = [{ method: 'CASH' }] as unknown as BranchPaymentMethodRow[];
const TOP = [{ productId: 'p1' }] as unknown as PosTopProduct[];

function context(ownerId: string | null = 'user-1', epoch = captureOfflineEpoch()) {
  return { ownerId, epoch, storage };
}

beforeEach(() => {
  storage = createMemoryOfflineStorage();
});

describe('write-pos-snapshots: the epoch', () => {
  it('writes when the epoch did not change', async () => {
    await savePosTopSnapshot(context(), 'store-a', TOP);

    expect(storage.writes).toBe(1);
    expect((await readPosTopSnapshot('user-1', 'store-a', storage))?.products).toEqual(TOP);
  });

  it('does NOT write when a sign-out started after the epoch was captured', async () => {
    const ctx = context();
    markOfflineClosing();
    markOfflineClosed();

    await savePosTopSnapshot(ctx, 'store-a', TOP);
    await savePosMethodsSnapshot(ctx, 'store-a', 'main', ROWS);
    await savePosStoreDataSnapshot(ctx, 'store-a', makeStoreData('store-a'));
    await savePosStartupSnapshot(ctx, { stores: [STORE_A], storeId: 'store-a', data: makeStoreData('store-a') });

    expect(storage.writes).toBe(0);
    expect(storage.snapshot('kv')).toEqual([]);
  });

  it('startup: the epoch is compared before EACH write (a clearing between the stores and the store data)', async () => {
    const ctx = context();
    const original = storage.putRecord.bind(storage);
    storage.putRecord = async (store, value) => {
      const saved = await original(store, value);
      // The first write (the list of stores) is done; a sign-out starts before the second
      markOfflineClosing();
      markOfflineClosed();

      return saved;
    };

    await savePosStartupSnapshot(ctx, { stores: [STORE_A], storeId: 'store-a', data: makeStoreData('store-a') });

    expect(storage.snapshot('kv').map((record) => (record as { key: string }).key)).toEqual([OFFLINE_KEYS.posStores]);
  });

  it('a null owner writes nothing', async () => {
    await savePosTopSnapshot(context(null), 'store-a', TOP);
    await savePosMethodsSnapshot(context(null), 'store-a', 'main', ROWS);
    await savePosStartupSnapshot(context(null), { stores: [STORE_A], storeId: 'store-a', data: makeStoreData('store-a') });

    expect(storage.writes).toBe(0);
  });

  it('a failing storage never throws', async () => {
    storage.failWrites(true);

    await savePosTopSnapshot(context(), 'store-a', TOP);
    await savePosStartupSnapshot(context(), { stores: [STORE_A], storeId: 'store-a', data: makeStoreData('store-a') });

    expect(storage.snapshot('kv')).toEqual([]);
  });
});

describe('write-pos-snapshots: what is saved', () => {
  it('the startup saves the stores and the chosen store data, without the cash shift', async () => {
    await savePosStartupSnapshot(context(), {
      stores: [STORE_A, STORE_B],
      storeId: 'store-a',
      data: makeStoreData('store-a', { nextSaleNumber: 12 }),
    });

    const stores = await storage.getRecord<{ value: unknown[] }>('kv', OFFLINE_KEYS.posStores);
    const data = await storage.getRecord<{ value: Record<string, unknown> }>('kv', OFFLINE_KEYS.posStoreData('store-a'));

    expect(stores?.value).toHaveLength(2);
    expect(Object.keys(data?.value ?? {}).sort()).toEqual(['branches', 'checkoutSettings', 'nextSaleNumber']);
    expect(data?.value.nextSaleNumber).toBe(12);
  });

  it('a startup with no chosen store (or no data) saves only the stores', async () => {
    await savePosStartupSnapshot(context(), { stores: [STORE_A], storeId: null, data: null });
    await savePosStartupSnapshot(context(), { stores: [STORE_A], storeId: 'store-a', data: null });

    expect(storage.snapshot('kv').map((r) => (r as { key: string }).key)).toEqual([OFFLINE_KEYS.posStores]);
  });

  it('a partial answer (branches or settings failed) is not saved as store data', async () => {
    await savePosStoreDataSnapshot(context(), 'store-a', makeStoreData('store-a', { branches: null }));
    await savePosStoreDataSnapshot(context(), 'store-a', makeStoreData('store-a', { checkoutSettings: null }));

    expect(storage.writes).toBe(0);
  });

  it('a failed sale number is saved as null (the rest is a good copy)', async () => {
    await savePosStoreDataSnapshot(context(), 'store-a', makeStoreData('store-a', { nextSaleNumber: null }));

    const read = await readPosStoreDataSnapshot('user-1', 'store-a', storage);

    expect(read?.data.nextSaleNumber).toEqual({ ok: false });
  });
});

describe('read-pos-snapshots', () => {
  it('store data comes back in the shape of the server answer', async () => {
    await savePosStoreDataSnapshot(context(), 'store-a', makeStoreData('store-a', { nextSaleNumber: 12 }));

    const read = await readPosStoreDataSnapshot('user-1', 'store-a', storage);

    expect(read?.ownerId).toBe('user-1');
    expect(read?.data.storeId).toBe('store-a');
    expect(read?.data.branches).toMatchObject({ ok: true, value: [{ id: 'main' }, { id: 'north' }] });
    expect(read?.data.checkoutSettings?.ok).toBe(true);
    expect(read?.data.nextSaleNumber).toEqual({ ok: true, value: 12 });
    expect(read?.data.cashShift).toBeUndefined();
    expect(Number.isNaN(Date.parse(read?.savedAt ?? ''))).toBe(false);
  });

  it('another person reads nothing, of any kind', async () => {
    await savePosStoreDataSnapshot(context(), 'store-a', makeStoreData('store-a'));
    await savePosMethodsSnapshot(context(), 'store-a', 'main', ROWS);
    await savePosTopSnapshot(context(), 'store-a', TOP);
    await savePosStartupSnapshot(context(), { stores: [STORE_A], storeId: 'store-a', data: makeStoreData('store-a') });

    expect(await readPosStoreDataSnapshot('user-2', 'store-a', storage)).toBeNull();
    expect(await readPosMethodsSnapshot('user-2', 'store-a', 'main', storage)).toBeNull();
    expect(await readPosTopSnapshot('user-2', 'store-a', storage)).toBeNull();
    expect(await readPosStartupSnapshot('user-2', null, storage)).toBeNull();
  });

  it('a saved store data without branches or settings is the same as nothing saved', async () => {
    await saveSnapshot(OFFLINE_KEYS.posStoreData('store-a'), 'user-1', { branches: null, checkoutSettings: {}, nextSaleNumber: 1 }, storage);
    await saveSnapshot(OFFLINE_KEYS.posStoreData('store-b'), 'user-1', { branches: [makeBranch('m', 'M')], checkoutSettings: null, nextSaleNumber: 1 }, storage);

    expect(await readPosStoreDataSnapshot('user-1', 'store-a', storage)).toBeNull();
    expect(await readPosStoreDataSnapshot('user-1', 'store-b', storage)).toBeNull();
  });

  it('methods and top products are read by store / branch', async () => {
    await savePosMethodsSnapshot(context(), 'store-a', 'main', ROWS);
    await savePosTopSnapshot(context(), 'store-a', TOP);

    expect((await readPosMethodsSnapshot('user-1', 'store-a', 'main', storage))?.rows).toEqual(ROWS);
    expect(await readPosMethodsSnapshot('user-1', 'store-a', 'north', storage)).toBeNull();
    expect((await readPosTopSnapshot('user-1', 'store-a', storage))?.products).toEqual(TOP);
    expect(await readPosTopSnapshot('user-1', 'store-b', storage)).toBeNull();
  });

  it('a value that is not an array (corrupt) reads as nothing', async () => {
    await saveSnapshot(OFFLINE_KEYS.posTop('store-a'), 'user-1', { nope: 1 }, storage);
    await saveSnapshot(OFFLINE_KEYS.posMethods('store-a', 'main'), 'user-1', 'x', storage);

    expect(await readPosTopSnapshot('user-1', 'store-a', storage)).toBeNull();
    expect(await readPosMethodsSnapshot('user-1', 'store-a', 'main', storage)).toBeNull();
  });
});

describe('readPosStartupSnapshot', () => {
  async function saveStores(ids: string[]) {
    await saveSnapshot(OFFLINE_KEYS.posStores, 'user-1', ids.map((id) => makeStore(id)), storage);
  }

  it('the remembered store when it has data', async () => {
    await saveStores(['store-a', 'store-b']);
    await savePosStoreDataSnapshot(context(), 'store-a', makeStoreData('store-a'));
    await savePosStoreDataSnapshot(context(), 'store-b', makeStoreData('store-b'));

    const read = await readPosStartupSnapshot('user-1', 'store-b', storage);

    expect(read?.storeId).toBe('store-b');
    expect(read?.stores.map((s) => s.id)).toEqual(['store-a', 'store-b']);
    expect(read?.data.storeId).toBe('store-b');
  });

  it('the first store that has data when the remembered one has none', async () => {
    await saveStores(['store-a', 'store-b', 'store-c']);
    await savePosStoreDataSnapshot(context(), 'store-c', makeStoreData('store-c'));

    expect((await readPosStartupSnapshot('user-1', 'store-b', storage))?.storeId).toBe('store-c');
    expect((await readPosStartupSnapshot('user-1', null, storage))?.storeId).toBe('store-c');
  });

  it('nothing when the list of stores is missing, empty, or no store has data', async () => {
    expect(await readPosStartupSnapshot('user-1', null, storage)).toBeNull();

    await saveStores([]);
    expect(await readPosStartupSnapshot('user-1', null, storage)).toBeNull();

    await saveStores(['store-a']);
    expect(await readPosStartupSnapshot('user-1', null, storage)).toBeNull();
  });

  it('carries when the list and the data were saved (the strip shows the oldest)', async () => {
    await saveStores(['store-a']);
    await savePosStoreDataSnapshot(context(), 'store-a', makeStoreData('store-a'));

    const read = await readPosStartupSnapshot('user-1', null, storage);

    expect(typeof read?.storesSavedAt).toBe('string');
    expect(typeof read?.dataSavedAt).toBe('string');
  });
});
