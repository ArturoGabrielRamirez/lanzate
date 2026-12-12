/**
 * runOfflinePreload Tests (spec 4.6)
 *
 * The storage is the in-memory one of `__tests__/helpers/create-memory-offline-storage.ts` and the server actions
 * are fakes, so this checks what the preload decides: what it saves per store, when it clears a store (only an
 * explicit refusal of access), when it must NOT write `preload:status` (any failure), and how it stops when a
 * sign-out starts or ends in the middle (epoch) or the session cookie disappears. No IndexedDB, no browser.
 */

import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

import { createMemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import type { MemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage';
import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants/messages';
import type { ServerResponse } from '@/features/global/types';
import {
  CATALOG_PAGE_SIZE,
  OFFLINE_MAX_PRELOAD_BRANCHES,
  OFFLINE_MAX_PRELOAD_STORES,
  OFFLINE_PRELOAD_LOCK_NAME,
  PRELOAD_ACTION_TIMEOUT_MS,
  PRELOAD_MIN_INTERVAL_MS,
} from '@/features/offline/constants/offline.constants';
import { listPreloadDocuments, runOfflinePreload } from '@/features/offline/services/run-offline-preload';
import type { OfflinePreloadActions, PreloadLockManager, RunOfflinePreloadParams } from '@/features/offline/services/run-offline-preload';
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types';
import type {
  OfflineCatalogMeta,
  OfflinePreloadStatus,
  OfflineSessionRecord,
  OfflineSnapshotRecord,
  OfflineStoreAccess,
} from '@/features/offline/types/offline-storage.types';
import { markOfflineClosed, markOfflineClosing, resetOfflineClosing } from '@/features/offline/utils/offline-lifecycle';
import { ORDER_ERROR_MESSAGES, SALE_ERROR_MESSAGES } from '@/features/sales/constants/messages';
import type { PosOfflineCatalogPage, PosOfflineCatalogProduct } from '@/features/sales/types/pos-offline-catalog.types';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';

const NOW = Date.parse('2026-12-05T12:00:00.000Z');
const OWNER = 'owner-1';

const ok = (payload: unknown) => ({ hasError: false, message: 'ok', payload }) as ServerResponse<never>;
const failure = (message: string) => ({ hasError: true, message, payload: null }) as ServerResponse<never>;

function access(id: string, patch: Partial<OfflineStoreAccess> = {}): OfflineStoreAccess {
  return { id, subdomain: `sub-${id}`, name: `Store ${id}`, role: 'OWNER', canSell: true, ...patch };
}

function product(id: string, patch: Partial<PosOfflineCatalogProduct> = {}): PosOfflineCatalogProduct {
  return {
    id,
    name: `Product ${id}`,
    imageUrl: null,
    isDigital: false,
    trackInventory: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    variants: [{ id: `${id}-v1`, sku: `SKU-${id}`, barcode: null, price: 100, trackInventory: true, label: null, stockByBranch: { b1: 2 } }],
    ...patch,
  };
}

interface FakeOptions {
  stores?: OfflineStoreAccess[];
  branches?: string[];
  /** products per store; paged in pages of `pageSize`. */
  catalog?: Record<string, PosOfflineCatalogProduct[]>;
  pageSize?: number;
}

function createActions(options: FakeOptions = {}) {
  const stores = options.stores ?? [access('store-a')];
  const branches = options.branches ?? ['b1'];
  const pageSize = options.pageSize ?? 1000;
  const posStore = (id: string) => ({ id, name: `Store ${id}`, subdomain: `sub-${id}` });
  const storeDataFor = (storeId: string) => ({
    storeId,
    branches: { ok: true, value: branches.map((id) => ({ id, name: id })) },
    checkoutSettings: { ok: true, value: { storeId } },
    nextSaleNumber: { ok: true, value: 41 },
  });

  const actions = {
    getOfflineSession: mock(async () => ok({ ownerId: OWNER, email: 'a@b.c', stores, generatedAt: '2026-12-05T11:59:00.000Z' })),
    getPosStartup: mock(async (input: { rememberedStoreId: string | null }) =>
      ok({
        stores: stores.filter((store) => store.canSell).map((store) => posStore(store.id)),
        storeId: input.rememberedStoreId,
        data: input.rememberedStoreId ? storeDataFor(input.rememberedStoreId) : null,
      })
    ),
    getPosStoreData: mock(async (input: { storeId: string; sections: string[]; branchId?: string }) =>
      input.sections.includes('paymentMethods')
        ? ok({ storeId: input.storeId, paymentMethods: { ok: true, value: [{ id: `pm-${input.branchId}` }] } })
        : ok(storeDataFor(input.storeId))
    ),
    getTopProducts: mock(async (storeId: string) => ok([{ id: `top-${storeId}` }])),
    getPosOfflineCatalog: mock(async (input: { storeId: string; cursor: string | null; limit: number }) => {
      const all = options.catalog?.[input.storeId] ?? [product(`${input.storeId}-p1`), product(`${input.storeId}-p2`)];
      const start = input.cursor ? Number(input.cursor) : 0;
      const slice = all.slice(start, start + pageSize);
      const next = start + pageSize < all.length ? String(start + pageSize) : null;
      const page: PosOfflineCatalogPage = { products: slice, nextCursor: next, generatedAt: '2026-12-05T11:59:30.000Z' };

      return ok(page);
    }),
  };

  return actions;
}

type FakeActions = ReturnType<typeof createActions>;

let storage: MemoryOfflineStorage;
let sendMessage: ReturnType<typeof mock<(message: unknown) => Promise<unknown>>>;

function run(actions: FakeActions, patch: Partial<RunOfflinePreloadParams> = {}) {
  return runOfflinePreload({
    locale: 'es',
    expectedOwnerId: OWNER,
    storage,
    actions: actions as unknown as OfflinePreloadActions,
    sendMessage: sendMessage as unknown as RunOfflinePreloadParams['sendMessage'],
    now: () => NOW,
    locks: null,
    ...patch,
  });
}

async function seedKv(key: string, value: unknown, ownerId = OWNER) {
  const record: OfflineSnapshotRecord<unknown> = { key, ownerId, schema: 1, savedAt: '2026-12-01T00:00:00.000Z', value };

  await storage.putRecord('kv', record);
}

async function seedCatalog(storeId: string, productIds: string[], ownerId = OWNER) {
  await storage.putRecords(
    'catalog',
    productIds.map((productId) => ({ storeId, productId, ownerId, savedAt: 'old', name: productId, searchText: productId, variants: [] }))
  );
}

function kv<T = unknown>(key: string): OfflineSnapshotRecord<T> | undefined {
  return (storage.snapshot('kv') as Array<OfflineSnapshotRecord<T>>).find((record) => record.key === key);
}

function kvKeys(): string[] {
  return (storage.snapshot('kv') as Array<{ key: string }>).map((record) => record.key).sort();
}

function catalogIds(storeId: string): string[] {
  return (storage.snapshot('catalog') as Array<{ storeId: string; productId: string }>)
    .filter((record) => record.storeId === storeId)
    .map((record) => record.productId)
    .sort();
}

/** A previous run, old enough that the preload runs again, for the given stores. */
async function seedStaleStatus(storeIds: string[]) {
  const status: OfflinePreloadStatus = {
    ownerId: OWNER,
    locale: 'es',
    storeIds,
    finishedAt: new Date(NOW - PRELOAD_MIN_INTERVAL_MS - 1000).toISOString(),
    stores: Object.fromEntries(storeIds.map((id) => [id, { status: 'ok' as const, productCount: 1 }])),
  };

  await seedKv(OFFLINE_KEYS.preloadStatus, status);

  return status;
}

beforeEach(() => {
  storage = createMemoryOfflineStorage();
  sendMessage = mock(async () => ({}));
  resetOfflineClosing();
});

afterEach(() => {
  // A test that left a clearing open must not hold the next one back.
  markOfflineClosed();
  resetOfflineClosing();
});

describe('runOfflinePreload: what it saves', () => {
  it('saves the session, the stores list, the data of each store, the methods of each branch, the top products and the catalog, and writes preload:status last', async () => {
    const actions = createActions({ stores: [access('store-a'), access('store-b', { role: 'EMPLOYEE' })], branches: ['b1', 'b2'] });
    const order: string[] = [];
    const putRecords = storage.putRecords;

    // `putRecord` goes through `putRecords` in the memory storage: log there, with the key of each record.
    storage.putRecords = async (store, values) => {
      order.push(`${store}:${values.map((value) => (value as { key?: string }).key ?? 'page').join(',')}`);

      return putRecords(store, values);
    };

    const result = await run(actions);

    expect(result).toEqual({
      status: 'done',
      stores: { 'store-a': { status: 'ok', productCount: 2 }, 'store-b': { status: 'ok', productCount: 2 } },
    });

    const session = (storage.snapshot('meta') as OfflineSessionRecord[])[0];

    expect(session).toMatchObject({ key: 'session', ownerId: OWNER, email: 'a@b.c', locale: 'es', validatedAt: '2026-12-05T11:59:00.000Z' });
    expect(session.stores.map((store) => store.id)).toEqual(['store-a', 'store-b']);

    expect(kvKeys()).toEqual(
      [
        'pos:stores',
        'pos:storeData:store-a',
        'pos:storeData:store-b',
        'pos:methods:store-a:b1',
        'pos:methods:store-a:b2',
        'pos:methods:store-b:b1',
        'pos:methods:store-b:b2',
        'pos:top:store-a',
        'pos:top:store-b',
        'catalog:meta:store-a',
        'catalog:meta:store-b',
        'preload:status',
      ].sort()
    );
    expect(kv<OfflineCatalogMeta>('catalog:meta:store-a')?.value).toEqual({ productCount: 2, complete: true });
    expect(catalogIds('store-a')).toEqual(['store-a-p1', 'store-a-p2']);
    expect(catalogIds('store-b')).toEqual(['store-b-p1', 'store-b-p2']);
    expect(order[0]).toBe('meta:session');
    expect(order[order.length - 1]).toBe('kv:preload:status');
    expect(order.filter((entry) => entry === 'kv:preload:status')).toHaveLength(1);

    const status = kv<OfflinePreloadStatus>('preload:status')?.value;

    expect(status).toMatchObject({ ownerId: OWNER, locale: 'es', storeIds: ['store-a', 'store-b'], finishedAt: new Date(NOW).toISOString() });
    expect(kv('pos:storeData:store-a')?.value).toEqual({
      branches: [
        { id: 'b1', name: 'b1' },
        { id: 'b2', name: 'b2' },
      ],
      checkoutSettings: { storeId: 'store-a' },
      nextSaleNumber: 41,
    });
  });

  it('the saved catalog has no cost field anywhere', async () => {
    await run(
      createActions({
        catalog: {
          'store-a': [product('p1', { variants: [{ id: 'v', sku: 'S', barcode: '123', price: 5, trackInventory: false, label: null, stockByBranch: {} }] })],
        },
      })
    );

    expect(JSON.stringify(storage.snapshot('catalog'))).not.toContain('cost');
    expect((storage.snapshot('catalog') as Array<{ searchText: string }>)[0].searchText).toBe('product p1 s 123');
  });

  it('pages the catalog: the cursor is passed along, the limit is the page size, one transaction per page', async () => {
    const products = Array.from({ length: 5 }, (_, index) => product(`p${index + 1}`));
    const actions = createActions({ catalog: { 'store-a': products }, pageSize: 2 });

    const result = await run(actions);

    expect(result).toMatchObject({ status: 'done', stores: { 'store-a': { status: 'ok', productCount: 5 } } });
    expect(actions.getPosOfflineCatalog.mock.calls.map((call) => call[0].cursor)).toEqual([null, '2', '4']);
    expect(actions.getPosOfflineCatalog.mock.calls.every((call) => call[0].limit === CATALOG_PAGE_SIZE)).toBe(true);
    expect(catalogIds('store-a')).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
  });

  it('removes the products the store no longer sells (and only of that store), then writes catalog:meta', async () => {
    await seedCatalog('store-a', ['gone', 'store-a-p1']);
    await seedCatalog('store-other', ['keep']);

    await run(createActions());

    expect(catalogIds('store-a')).toEqual(['store-a-p1', 'store-a-p2']);
    expect(catalogIds('store-other')).toEqual(['keep']);
    expect(kv<OfflineCatalogMeta>('catalog:meta:store-a')?.value).toEqual({ productCount: 2, complete: true });
  });

  it('caps the payment methods at OFFLINE_MAX_PRELOAD_BRANCHES branches per store', async () => {
    const branches = Array.from({ length: OFFLINE_MAX_PRELOAD_BRANCHES + 2 }, (_, index) => `b${index}`);
    const actions = createActions({ branches });

    await run(actions);

    const methodCalls = actions.getPosStoreData.mock.calls.filter((call) => call[0].sections.includes('paymentMethods'));

    expect(methodCalls).toHaveLength(OFFLINE_MAX_PRELOAD_BRANCHES);
  });

  it('a part that did not come back is saved as null and the run goes on; a methods section that is not ok is not saved', async () => {
    const actions = createActions();

    actions.getPosStartup.mockImplementation(async (input) =>
      ok({
        stores: [{ id: 'store-a' }],
        storeId: input.rememberedStoreId,
        data: { storeId: 'store-a', branches: { ok: true, value: [{ id: 'b1' }] }, checkoutSettings: { ok: false }, nextSaleNumber: { ok: false } },
      })
    );
    actions.getPosStoreData.mockImplementation(async () => ok({ storeId: 'store-a', paymentMethods: { ok: false } }));

    const result = await run(actions);

    expect(result.status).toBe('done');
    expect(kv('pos:storeData:store-a')?.value).toEqual({ branches: [{ id: 'b1' }], checkoutSettings: null, nextSaleNumber: null });
    expect(kv('pos:methods:store-a:b1')).toBeUndefined();
  });

  it('preloads at most OFFLINE_MAX_PRELOAD_STORES stores, the remembered one first', async () => {
    const stores = Array.from({ length: OFFLINE_MAX_PRELOAD_STORES + 2 }, (_, index) => access(`store-${index}`));
    const actions = createActions({ stores });

    await run(actions, { rememberedStoreId: 'store-4' });

    expect(actions.getPosStartup.mock.calls[0][0]).toEqual({ rememberedStoreId: 'store-4' });

    const catalogStores = actions.getPosOfflineCatalog.mock.calls.map((call) => call[0].storeId);

    expect(new Set(catalogStores).size).toBe(OFFLINE_MAX_PRELOAD_STORES);
    expect(catalogStores[0]).toBe('store-4');
  });

  it('asks the worker for the pages: the offline screen, the dashboard, the POS, operations of the OWNED stores and the home of the others', async () => {
    await run(createActions({ stores: [access('store-a'), access('store-b', { role: 'EMPLOYEE' })] }));

    expect(sendMessage.mock.calls.map((call) => call[0])).toEqual([
      {
        type: 'PRECACHE_DOCS',
        urls: ['/es/offline', '/es/dashboard', '/es/new-sale', '/es/stores/sub-store-a/operations', '/es/stores/sub-store-b'],
      },
    ]);
  });

  it('listPreloadDocuments: with no stores, the three fixed pages (offline screen, dashboard and POS)', () => {
    expect(listPreloadDocuments('en', [])).toEqual(['/en/offline', '/en/dashboard', '/en/new-sale']);
  });

  it('listPreloadDocuments: an employee store adds its bare home, an owned store its operations page', () => {
    expect(listPreloadDocuments('en', [access('x', { role: 'EMPLOYEE' })])).toEqual([
      '/en/offline',
      '/en/dashboard',
      '/en/new-sale',
      '/en/stores/sub-x',
    ]);
    expect(listPreloadDocuments('es', [access('a'), access('b', { role: 'EMPLOYEE' })])).toEqual([
      '/es/offline',
      '/es/dashboard',
      '/es/new-sale',
      '/es/stores/sub-a/operations',
      '/es/stores/sub-b',
    ]);
  });
});

describe('runOfflinePreload: freshness, owner and lock', () => {
  it('a recent preload of the same owner, locale and stores is skipped as fresh; the session is still saved', async () => {
    await seedKv(OFFLINE_KEYS.preloadStatus, {
      ownerId: OWNER,
      locale: 'es',
      storeIds: ['store-a'],
      finishedAt: new Date(NOW - 1000).toISOString(),
      stores: {},
    });

    const actions = createActions();
    const result = await run(actions);

    expect(result).toEqual({ status: 'skipped', reason: 'fresh' });
    expect(actions.getPosStartup).not.toHaveBeenCalled();
    expect(sendMessage).not.toHaveBeenCalled();
    expect(storage.snapshot('meta')).toHaveLength(1);
  });

  it('force ignores a fresh status', async () => {
    await seedKv(OFFLINE_KEYS.preloadStatus, { ownerId: OWNER, locale: 'es', storeIds: ['store-a'], finishedAt: new Date(NOW - 1000).toISOString(), stores: {} });

    expect((await run(createActions(), { force: true })).status).toBe('done');
  });

  it('owner-mismatch: the server answers another person than the local session; nothing is saved', async () => {
    const actions = createActions();
    const result = await run(actions, { expectedOwnerId: 'someone-else' });

    expect(result).toEqual({ status: 'failed', reason: 'owner-mismatch' });
    expect(storage.writes).toBe(0);
    expect(actions.getPosStartup).not.toHaveBeenCalled();
  });

  it('without an expected owner it does not compare', async () => {
    expect((await run(createActions(), { expectedOwnerId: null })).status).toBe('done');
  });

  it('a preload status of another owner does not make it fresh', async () => {
    await seedKv(
      OFFLINE_KEYS.preloadStatus,
      { ownerId: OWNER, locale: 'es', storeIds: ['store-a'], finishedAt: new Date(NOW - 1000).toISOString(), stores: {} },
      'another-owner'
    );

    expect((await run(createActions())).status).toBe('done');
  });

  it('uses the Web Lock with ifAvailable; when another tab holds it: skipped locked, nothing is called', async () => {
    const request = mock(async (_name: string, _options: { ifAvailable: boolean }, callback: (lock: object | null) => Promise<unknown>) => callback(null));
    const actions = createActions();
    const result = await run(actions, { locks: { request } as unknown as PreloadLockManager });

    expect(result).toEqual({ status: 'skipped', reason: 'locked' });
    expect(request.mock.calls[0][0]).toBe(OFFLINE_PRELOAD_LOCK_NAME);
    expect(request.mock.calls[0][1]).toEqual({ ifAvailable: true });
    expect(actions.getOfflineSession).not.toHaveBeenCalled();
  });

  it('with the lock granted it runs inside it', async () => {
    const request = mock(async (_name: string, _options: { ifAvailable: boolean }, callback: (lock: object | null) => Promise<unknown>) => callback({}));
    const result = await run(createActions(), { locks: { request } as unknown as PreloadLockManager });

    expect(result.status).toBe('done');
  });

  it('a lock manager that throws ends as failed, never as an exception', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const request = mock(async () => {
        throw new Error('locks broken');
      });

      expect(await run(createActions(), { locks: { request } as unknown as PreloadLockManager })).toEqual({ status: 'failed', reason: 'error' });
    } finally {
      warn.mockRestore();
    }
  });
});

describe('runOfflinePreload: access lost and stores without access', () => {
  it('a store with canSell false: its saved data goes away and it is skipped as "access"; the sellable one is saved', async () => {
    await seedKv('pos:storeData:store-x', { old: true });
    await seedKv('pos:top:store-x', []);
    await seedKv('pos:methods:store-x:b1', []);
    await seedKv('catalog:meta:store-x', { productCount: 1, complete: true });
    await seedCatalog('store-x', ['p']);

    const result = await run(createActions({ stores: [access('store-a'), access('store-x', { canSell: false })] }));

    expect(result).toMatchObject({ status: 'done', stores: { 'store-a': { status: 'ok' }, 'store-x': { status: 'skipped', reason: 'access' } } });
    expect(kvKeys().filter((key) => key.includes('store-x'))).toEqual([]);
    expect(catalogIds('store-x')).toEqual([]);
  });

  it('clearing one store does not touch another one (ids of the same length)', async () => {
    await seedKv('pos:top:store-y', ['keep']);
    await seedCatalog('store-y', ['keep']);

    await run(createActions({ stores: [access('store-a'), access('store-x', { canSell: false })] }));

    expect(kv('pos:top:store-y')).toBeDefined();
    expect(catalogIds('store-y')).toEqual(['keep']);
  });

  it('a store saved by the last preload that is no longer in the session is cleared too', async () => {
    await seedStaleStatus(['store-a', 'store-gone']);
    await seedKv('pos:storeData:store-gone', { old: true });
    await seedCatalog('store-gone', ['p']);

    await run(createActions());

    expect(kv('pos:storeData:store-gone')).toBeUndefined();
    expect(catalogIds('store-gone')).toEqual([]);
  });

  it('a server refusal for one store (NO_PERMISSION): that store is cleared and skipped, the others continue and the run is done', async () => {
    await seedKv('pos:top:store-b', ['old']);
    await seedCatalog('store-b', ['old']);

    const actions = createActions({ stores: [access('store-a'), access('store-b')] });
    const original = actions.getPosStoreData.getMockImplementation()!;

    actions.getPosStoreData.mockImplementation(async (input) => (input.storeId === 'store-b' ? failure(STORE_ERROR_MESSAGES.NO_PERMISSION) : original(input)));

    const result = await run(actions);

    expect(result).toMatchObject({ status: 'done', stores: { 'store-a': { status: 'ok' }, 'store-b': { status: 'skipped', reason: 'access' } } });
    expect(kv('pos:top:store-b')).toBeUndefined();
    expect(catalogIds('store-b')).toEqual([]);
    expect(catalogIds('store-a')).toHaveLength(2);
    expect(kv<OfflinePreloadStatus>('preload:status')?.value.stores['store-b']).toEqual({ status: 'skipped', reason: 'access' });
  });

  it.each([
    ['NOT_FOUND', STORE_ERROR_MESSAGES.NOT_FOUND],
    ['DISABLED', STORE_ERROR_MESSAGES.DISABLED],
    ['NO_PERMISSION', STORE_ERROR_MESSAGES.NO_PERMISSION],
    ['CLOSED', STORE_ERROR_MESSAGES.CLOSED],
  ])('a %s refusal on the catalog page also clears and skips the store', async (_name, message) => {
    await seedCatalog('store-a', ['old']);

    const actions = createActions();

    actions.getPosOfflineCatalog.mockImplementation(async () => failure(message));

    const result = await run(actions);

    expect(result).toMatchObject({ status: 'done', stores: { 'store-a': { status: 'skipped', reason: 'access' } } });
    expect(catalogIds('store-a')).toEqual([]);
    expect(kv('catalog:meta:store-a')).toBeUndefined();
  });

  it('no sellable store at all: the saved pos:stores is deleted (the lost stores are not offered) and the run is done', async () => {
    await seedKv(OFFLINE_KEYS.posStores, [{ id: 'store-x' }]);

    const actions = createActions({ stores: [access('store-x', { canSell: false })] });
    const result = await run(actions);

    expect(result).toMatchObject({ status: 'done', stores: { 'store-x': { status: 'skipped', reason: 'access' } } });
    expect(kv(OFFLINE_KEYS.posStores)).toBeUndefined();
    expect(actions.getPosStartup).not.toHaveBeenCalled();
    expect(actions.getPosOfflineCatalog).not.toHaveBeenCalled();
    expect(kv('preload:status')).toBeDefined();
  });
});

describe('runOfflinePreload: errors that are not a refusal never delete', () => {
  it('a generic server error on page 2 of the catalog: the saved store stays, no catalog:meta, no preload:status, failed server', async () => {
    const stale = await seedStaleStatus(['store-a']);

    await seedKv('pos:top:store-a', ['old-top']);
    await seedKv('catalog:meta:store-a', { productCount: 7, complete: true });
    await seedCatalog('store-a', ['old-1', 'old-2']);

    const actions = createActions({ catalog: { 'store-a': [product('p1'), product('p2'), product('p3')] }, pageSize: 2 });
    const original = actions.getPosOfflineCatalog.getMockImplementation()!;

    actions.getPosOfflineCatalog.mockImplementation(async (input) => (input.cursor ? failure('errors.generic') : original(input)));

    const result = await run(actions);

    expect(result).toEqual({ status: 'failed', reason: 'server' });
    expect(catalogIds('store-a')).toEqual(['old-1', 'old-2', 'p1', 'p2']);
    expect(kv<OfflineCatalogMeta>('catalog:meta:store-a')?.value).toEqual({ productCount: 7, complete: true });
    expect(kv<OfflinePreloadStatus>('preload:status')?.value).toEqual(stale);
  });

  it.each([
    ['getPosStartup', (actions: FakeActions) => actions.getPosStartup.mockImplementation(async () => failure('errors.generic'))],
    [
      'getPosStoreData (second store)',
      (actions: FakeActions) => {
        const original = actions.getPosStoreData.getMockImplementation()!;

        actions.getPosStoreData.mockImplementation(async (input) => (input.storeId === 'store-b' ? failure('timeout') : original(input)));
      },
    ],
    ['getTopProducts', (actions: FakeActions) => actions.getTopProducts.mockImplementation(async () => failure('errors.generic'))],
    ['getPosOfflineCatalog', (actions: FakeActions) => actions.getPosOfflineCatalog.mockImplementation(async () => failure('lock timeout'))],
  ])('a generic error from %s: failed server, nothing cleared, preload:status not written', async (_name, breakIt) => {
    await seedKv('pos:top:store-b', ['old']);
    await seedCatalog('store-b', ['old']);

    const actions = createActions({ stores: [access('store-a'), access('store-b')] });

    breakIt(actions);

    const result = await run(actions);

    expect(result).toEqual({ status: 'failed', reason: 'server' });
    expect(kv('pos:top:store-b')).toBeDefined();
    expect(catalogIds('store-b')).toEqual(['old']);
    expect(kv('preload:status')).toBeUndefined();
  });

  it('an answer without payload and without error is treated as a server error too', async () => {
    const actions = createActions();

    actions.getTopProducts.mockImplementation(async () => ({ hasError: false, message: '', payload: null }) as ServerResponse<never>);

    expect(await run(actions)).toEqual({ status: 'failed', reason: 'server' });
    expect(kv('preload:status')).toBeUndefined();
  });

  it('an action that rejects (no network): failed no-response, nothing written after, nothing cleared', async () => {
    await seedCatalog('store-a', ['old']);

    const actions = createActions();

    actions.getTopProducts.mockImplementation(async () => {
      throw new TypeError('Failed to fetch');
    });

    expect(await run(actions)).toEqual({ status: 'failed', reason: 'no-response' });
    expect(catalogIds('store-a')).toEqual(['old']);
    expect(kv('preload:status')).toBeUndefined();
  });

  it('an action that never answers is cut at the action timeout and counts as no-response', async () => {
    const actions = createActions();

    actions.getTopProducts.mockImplementation(() => new Promise<ServerResponse<never>>(() => {}));

    const started = Date.now();

    expect(await run(actions, { actionTimeoutMs: 30 })).toEqual({ status: 'failed', reason: 'no-response' });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(kv('preload:status')).toBeUndefined();
  });

  it('the default action timeout is 30 s (a slow action is not cut earlier)', () => {
    expect(PRELOAD_ACTION_TIMEOUT_MS).toBe(30_000);
  });

  it('a fast answer clears its timer: every action timer that was set is cleared', async () => {
    const setTimeoutSpy = spyOn(globalThis, 'setTimeout');
    const clearTimeoutSpy = spyOn(globalThis, 'clearTimeout');

    try {
      await run(createActions());

      const actionTimers = setTimeoutSpy.mock.calls.filter((call) => call[1] === PRELOAD_ACTION_TIMEOUT_MS).length;

      expect(actionTimers).toBeGreaterThan(0);
      expect(clearTimeoutSpy.mock.calls.length).toBeGreaterThanOrEqual(actionTimers);
    } finally {
      setTimeoutSpy.mockRestore();
      clearTimeoutSpy.mockRestore();
    }
  });
});

describe('runOfflinePreload: NOT_AUTHENTICATED', () => {
  it('the session itself: failed not-authenticated; any other session error is just "error"', async () => {
    const actions = createActions();

    actions.getOfflineSession.mockImplementation(async () => failure(AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED));
    expect(await run(actions)).toEqual({ status: 'failed', reason: 'not-authenticated' });

    actions.getOfflineSession.mockImplementation(async () => failure('errors.generic'));
    expect(await run(actions)).toEqual({ status: 'failed', reason: 'error' });
    expect(storage.writes).toBe(0);
  });

  it.each([
    ['getPosStartup / SALE', 'getPosStartup', SALE_ERROR_MESSAGES.NOT_AUTHENTICATED, 'store-a'],
    ['getTopProducts / SALE', 'getTopProducts', SALE_ERROR_MESSAGES.NOT_AUTHENTICATED, 'store-a'],
    ['getPosOfflineCatalog / ORDER', 'getPosOfflineCatalog', ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED, 'store-a'],
    ['getPosStoreData (second store) / AUTH', 'getPosStoreData', AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED, 'store-b'],
  ] as const)('%s mid-run: failed not-authenticated, nothing is cleared and preload:status is not written', async (_name, action, message, untouchedStore) => {
    await seedCatalog('store-a', ['old']);
    await seedCatalog('store-b', ['old']);

    const actions = createActions({ stores: [access('store-a'), access('store-b')] });

    if (action === 'getPosStoreData') {
      const original = actions.getPosStoreData.getMockImplementation()!;

      actions.getPosStoreData.mockImplementation(async (input) => (input.storeId === 'store-b' ? failure(message) : original(input)));
    } else {
      (actions[action] as ReturnType<typeof mock>).mockImplementation(async () => failure(message));
    }

    const result = await run(actions);

    expect(result).toEqual({ status: 'failed', reason: 'not-authenticated' });
    // The store whose call answered NOT_AUTHENTICATED keeps what it had (it is not even rewritten).
    expect(catalogIds(untouchedStore)).toEqual(['old']);
    expect(kv('preload:status')).toBeUndefined();
  });
});

describe('runOfflinePreload: failed writes never say "done"', () => {
  it('every write failing (quota, private mode): failed storage on the first write, nothing else is asked', async () => {
    storage.failWrites(true);

    const actions = createActions();

    expect(await run(actions)).toEqual({ status: 'failed', reason: 'storage' });
    expect(actions.getPosStartup).not.toHaveBeenCalled();
  });

  it('a catalog page that does not save: failed storage, no catalog:meta, no preload:status, no leftovers sweep', async () => {
    await seedCatalog('store-a', ['old']);

    const putRecords = storage.putRecords;

    storage.putRecords = async (store, values) => (store === 'catalog' ? false : putRecords(store, values));

    expect(await run(createActions())).toEqual({ status: 'failed', reason: 'storage' });
    expect(kv('catalog:meta:store-a')).toBeUndefined();
    expect(kv('preload:status')).toBeUndefined();
    expect(catalogIds('store-a')).toEqual(['old']);
  });

  it('writes that start failing after the catalog page came back: failed storage and no preload:status', async () => {
    const actions = createActions();
    const original = actions.getPosOfflineCatalog.getMockImplementation()!;

    actions.getPosOfflineCatalog.mockImplementation(async (input) => {
      const answer = await original(input);

      storage.failWrites(true);

      return answer;
    });

    expect(await run(actions)).toEqual({ status: 'failed', reason: 'storage' });
    expect(kv('catalog:meta:store-a')).toBeUndefined();
    expect(kv('preload:status')).toBeUndefined();
  });

  it('the keys read that fails (null) before the sweep: failed storage, no catalog:meta', async () => {
    storage.getCatalogKeysByStore = async () => null;

    expect(await run(createActions())).toEqual({ status: 'failed', reason: 'storage' });
    expect(kv('catalog:meta:store-a')).toBeUndefined();
    expect(kv('preload:status')).toBeUndefined();
  });

  it('the leftovers delete that fails: failed storage, no catalog:meta', async () => {
    await seedCatalog('store-a', ['gone']);
    storage.deleteRecords = async () => false;

    expect(await run(createActions())).toEqual({ status: 'failed', reason: 'storage' });
    expect(kv('catalog:meta:store-a')).toBeUndefined();
    expect(kv('preload:status')).toBeUndefined();
  });

  it('a storage that throws (not just false) ends as failed error, never as an exception', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      storage.getRecord = async () => {
        throw new Error('idb exploded');
      };

      expect(await run(createActions())).toEqual({ status: 'failed', reason: 'error' });
    } finally {
      warn.mockRestore();
    }
  });
});

describe('runOfflinePreload: connection hints', () => {
  it.each([
    ['saveData', { saveData: true }],
    ['2g', { effectiveType: '2g' }],
    ['slow-2g', { effectiveType: 'slow-2g' }],
  ])('%s: the catalog is not downloaded, the store data is, and the previous catalog and its meta stay', async (_name, connection) => {
    await seedKv('catalog:meta:store-a', { productCount: 9, complete: true });
    await seedCatalog('store-a', ['old']);

    const actions = createActions();
    const result = await run(actions, { connection });

    expect(result).toMatchObject({ status: 'done', stores: { 'store-a': { status: 'ok', reason: 'saveData' } } });
    expect(actions.getPosOfflineCatalog).not.toHaveBeenCalled();
    expect(kv('pos:top:store-a')).toBeDefined();
    expect(catalogIds('store-a')).toEqual(['old']);
    expect(kv<OfflineCatalogMeta>('catalog:meta:store-a')?.value).toEqual({ productCount: 9, complete: true });
  });

  it('a good connection (4g) downloads the catalog', async () => {
    const actions = createActions();

    await run(actions, { connection: { saveData: false, effectiveType: '4g' } });

    expect(actions.getPosOfflineCatalog).toHaveBeenCalled();
  });
});

describe('runOfflinePreload: sign-out in the middle (epoch) and lost session cookie', () => {
  it('starts while a clearing is in progress: skipped closing, nothing is called; after it ended it runs', async () => {
    const actions = createActions();

    markOfflineClosing();

    expect(await run(actions)).toEqual({ status: 'skipped', reason: 'closing' });
    expect(actions.getOfflineSession).not.toHaveBeenCalled();

    markOfflineClosed();

    expect((await run(actions)).status).toBe('done');
  });

  it('a sign-out that starts and finishes (database deleted) while an action is in flight: aborted, nothing is written afterwards and the database is not recreated', async () => {
    const actions = createActions({ stores: [access('store-a'), access('store-b')] });
    const original = actions.getPosStoreData.getMockImplementation()!;

    actions.getPosStoreData.mockImplementation(async (input) => {
      if (input.storeId === 'store-b') {
        markOfflineClosing();
        await storage.deleteDatabase();
        markOfflineClosed();
      }

      return original(input);
    });

    const result = await run(actions);

    expect(result).toEqual({ status: 'aborted' });
    expect(storage.recreated).toBe(false);
    expect(storage.databaseDeleted).toBe(true);
    expect(kvKeys()).toEqual([]);
    expect(storage.snapshot('catalog')).toEqual([]);
    expect(storage.snapshot('meta')).toEqual([]);
  });

  it('the clearing is still open when the action comes back: the old epoch is not current, so it is aborted too', async () => {
    const actions = createActions();

    actions.getTopProducts.mockImplementation(async () => {
      markOfflineClosing();

      return ok([]);
    });

    expect(await run(actions)).toEqual({ status: 'aborted' });
    expect(kv('preload:status')).toBeUndefined();
  });

  it('an action that FAILS after the sign-out started is aborted, not reported as a network failure', async () => {
    const actions = createActions();

    actions.getTopProducts.mockImplementation(async () => {
      markOfflineClosing();
      markOfflineClosed();
      throw new TypeError('Failed to fetch');
    });

    expect(await run(actions)).toEqual({ status: 'aborted' });
  });

  it('a sign-out that lands during a write: aborted right after it, and nothing more is written', async () => {
    const putRecord = storage.putRecord;
    let seen = 0;

    storage.putRecord = async (store, value) => {
      seen += 1;

      if (seen === 2) {
        markOfflineClosing();
        markOfflineClosed();
      }

      return putRecord(store, value);
    };

    const actions = createActions();

    expect(await run(actions)).toEqual({ status: 'aborted' });
    expect(kv('preload:status')).toBeUndefined();
    expect(actions.getPosOfflineCatalog).not.toHaveBeenCalled();
  });

  it('a sign-out during a refusal cleanup does not recreate the database (clearStoreSnapshots checks the epoch between steps)', async () => {
    const actions = createActions({ stores: [access('store-a'), access('store-x', { canSell: false })] });
    const deleteWhere = storage.deleteWhere;

    storage.deleteWhere = async (store, predicate) => {
      const done = await deleteWhere(store, predicate);

      markOfflineClosing();
      await storage.deleteDatabase();
      markOfflineClosed();

      return done;
    };

    expect(await run(actions)).toEqual({ status: 'aborted' });
    expect(storage.recreated).toBe(false);
  });

  it('hasSession false from the start (cookie gone, no BroadcastChannel to hear it): aborted before any call', async () => {
    const actions = createActions();

    expect(await run(actions, { hasSession: () => false })).toEqual({ status: 'aborted' });
    expect(actions.getOfflineSession).not.toHaveBeenCalled();
    expect(storage.writes).toBe(0);
  });

  it('hasSession turning false mid-run: aborted, no preload:status and no more writes', async () => {
    let signedIn = true;
    const actions = createActions();

    actions.getTopProducts.mockImplementation(async () => {
      signedIn = false;

      return ok([]);
    });

    const result = await run(actions, { hasSession: () => signedIn });

    expect(result).toEqual({ status: 'aborted' });
    expect(kv('preload:status')).toBeUndefined();
    expect(kv('pos:top:store-a')).toBeUndefined();
    expect(actions.getPosOfflineCatalog).not.toHaveBeenCalled();
  });

  it('hasSession true throughout does not interfere', async () => {
    expect((await run(createActions(), { hasSession: () => true })).status).toBe('done');
  });
});

describe('runOfflinePreload: saved pages of a lost store (DELETE_DOCS)', () => {
  const lost = access('store-lost', { subdomain: 'perdida', role: 'EMPLOYEE' });
  const kept = access('store-a');
  const LOST_URLS = ['/es/stores/perdida', '/es/stores/perdida/operations', '/en/stores/perdida', '/en/stores/perdida/operations'].sort();

  async function seedSession(ownerId: string, stores: OfflineStoreAccess[]) {
    const record: OfflineSessionRecord = { key: 'session', ownerId, email: 'old@b.c', locale: 'es', stores, validatedAt: '2026-12-01T00:00:00.000Z' };

    await storage.putRecord('meta', record);
  }

  function savedSession(): OfflineSessionRecord {
    return (storage.snapshot('meta') as OfflineSessionRecord[])[0];
  }

  function deleteCalls() {
    return sendMessage.mock.calls.filter((call) => (call[0] as { type: string }).type === 'DELETE_DOCS');
  }

  it('sends DELETE_DOCS with the four pages of the lost store BEFORE the new session record is saved', async () => {
    await seedSession(OWNER, [kept, lost]);

    const order: string[] = [];
    const putRecords = storage.putRecords;

    storage.putRecords = async (store, values) => {
      if (store === 'meta') {
        order.push('save-session');
      }

      return putRecords(store, values);
    };
    sendMessage = mock(async (message: unknown) => {
      if ((message as { type: string }).type === 'DELETE_DOCS') {
        order.push('delete');
      }

      return {};
    });

    const result = await run(createActions({ stores: [kept] }));

    expect(result.status).toBe('done');
    expect(order.slice(0, 2)).toEqual(['delete', 'save-session']);
    expect(deleteCalls()).toHaveLength(1);
    expect(((deleteCalls()[0][0] as { urls: string[] }).urls).sort()).toEqual(LOST_URLS);
    expect(savedSession().stores.map((store) => store.id)).toEqual(['store-a']);
  });

  it('no store lost: DELETE_DOCS is not sent', async () => {
    await seedSession(OWNER, [kept]);

    await run(createActions({ stores: [kept, access('store-new')] }));

    expect(deleteCalls()).toHaveLength(0);
  });

  it('a store that only lost canSell: DELETE_DOCS is not sent', async () => {
    await seedSession(OWNER, [kept]);

    await run(createActions({ stores: [{ ...kept, canSell: false }] }));

    expect(deleteCalls()).toHaveLength(0);
  });

  it('no previous record: nothing to delete', async () => {
    await run(createActions({ stores: [kept] }));

    expect(deleteCalls()).toHaveLength(0);
  });

  it('a record of another person: no delete message (it says nothing about what this person lost)', async () => {
    await seedSession('someone-else', [kept, lost]);

    const result = await run(createActions({ stores: [kept] }));

    expect(result.status).toBe('done');
    expect(deleteCalls()).toHaveLength(0);
    expect(savedSession().ownerId).toBe(OWNER);
  });

  it('worker present and the answer is null: failed no-response, the old record stays intact, nothing else is saved', async () => {
    await seedSession(OWNER, [kept, lost]);
    sendMessage = mock(async () => null);

    const actions = createActions({ stores: [kept] });
    const result = await run(actions, { hasServiceWorker: async () => true });

    expect(result).toEqual({ status: 'failed', reason: 'no-response' });
    expect(savedSession()).toMatchObject({ ownerId: OWNER, email: 'old@b.c', validatedAt: '2026-12-01T00:00:00.000Z' });
    expect(savedSession().stores.map((store) => store.id)).toEqual(['store-a', 'store-lost']);
    expect(kv('preload:status')).toBeUndefined();
    expect(actions.getPosStartup).not.toHaveBeenCalled();
    expect(actions.getPosOfflineCatalog).not.toHaveBeenCalled();
    expect(sendMessage.mock.calls.some((call) => (call[0] as { type: string }).type === 'PRECACHE_DOCS')).toBe(false);
  });

  it('the next run asks again (the old record still has the lost store) and, once answered, finishes', async () => {
    await seedSession(OWNER, [kept, lost]);
    sendMessage = mock(async () => null);

    expect((await run(createActions({ stores: [kept] }), { hasServiceWorker: async () => true })).status).toBe('failed');

    sendMessage = mock(async () => ({}));

    expect((await run(createActions({ stores: [kept] }), { hasServiceWorker: async () => true })).status).toBe('done');
    expect(deleteCalls()).toHaveLength(1);
    expect(savedSession().stores.map((store) => store.id)).toEqual(['store-a']);
  });

  it('answer null but no worker: the run goes on and saves the new record', async () => {
    await seedSession(OWNER, [kept, lost]);
    sendMessage = mock(async () => null);

    const result = await run(createActions({ stores: [kept] }), { hasServiceWorker: async () => false });

    expect(result.status).toBe('done');
    expect(savedSession().stores.map((store) => store.id)).toEqual(['store-a']);
  });

  it('answer null and `hasServiceWorker` not given: same as no worker', async () => {
    await seedSession(OWNER, [kept, lost]);
    sendMessage = mock(async () => null);

    expect((await run(createActions({ stores: [kept] }))).status).toBe('done');
  });

  it('a sign-out that lands before the message is sent: aborted, DELETE_DOCS never sent, the record is not rewritten', async () => {
    await seedSession(OWNER, [kept, lost]);

    const getRecord = storage.getRecord;

    storage.getRecord = (async (...args: Parameters<typeof getRecord>) => {
      const found = await getRecord(...args);

      if (args[0] === 'meta' && args[1] === 'session') {
        markOfflineClosing();
        markOfflineClosed();
      }

      return found;
    }) as typeof getRecord;

    const result = await run(createActions({ stores: [kept] }), { hasServiceWorker: async () => true });

    expect(result).toEqual({ status: 'aborted' });
    expect(deleteCalls()).toHaveLength(0);
    expect(savedSession().email).toBe('old@b.c');
  });

  it('a sign-out while DELETE_DOCS is in flight: aborted even if the worker answered null, the record is not rewritten', async () => {
    await seedSession(OWNER, [kept, lost]);
    sendMessage = mock(async () => {
      markOfflineClosing();
      markOfflineClosed();

      return null;
    });

    const result = await run(createActions({ stores: [kept] }), { hasServiceWorker: async () => true });

    expect(result).toEqual({ status: 'aborted' });
    expect(savedSession().email).toBe('old@b.c');
  });
});
