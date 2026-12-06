'use client'

import { indexedDbOfflineStorage } from '@/features/offline/data/offline-storage.data'
import type { OfflineStorage } from '@/features/offline/types/offline-storage-port.types'
import { OFFLINE_KEYS, OFFLINE_SNAPSHOT_SCHEMA } from '@/features/offline/types/offline-storage.types'
import type {
  OfflineCatalogProduct,
  OfflineSessionRecord,
  OfflineSnapshotRecord,
} from '@/features/offline/types/offline-storage.types'
import { notifyOfflineCatalogChanged } from '@/features/offline/utils/catalog-change-notifier'
import { isSnapshotUsable } from '@/features/offline/utils/is-snapshot-usable'
import { selectSnapshotsToDelete } from '@/features/offline/utils/select-snapshots-to-delete'


/**
 * Reads and writes of the saved data (`kv`, `meta` and `catalog` of `lanzate_offline`). Every function takes the
 * storage as its last parameter (the IndexedDB one by default) so the preload and the tests can inject another.
 * None of them throws: a failure answers `null` / `false`.
 */

/** Saves `value` under `key` for `ownerId`, stamped with the current `schema` and the time. */
export async function saveSnapshot<T>(
  key: string,
  ownerId: string,
  value: T,
  storage: OfflineStorage = indexedDbOfflineStorage
): Promise<boolean> {
  const record: OfflineSnapshotRecord<T> = {
    key,
    ownerId,
    schema: OFFLINE_SNAPSHOT_SCHEMA,
    savedAt: new Date().toISOString(),
    value,
  }

  return storage.putRecord('kv', record)
}

/** The record under `key`, only if it belongs to `ownerId` and has the current `schema`; otherwise `null`. */
export async function readSnapshot<T>(
  key: string,
  ownerId: string,
  storage: OfflineStorage = indexedDbOfflineStorage
): Promise<OfflineSnapshotRecord<T> | null> {
  const record = await storage.getRecord<OfflineSnapshotRecord<T>>('kv', key)

  return isSnapshotUsable(record, ownerId, OFFLINE_SNAPSHOT_SCHEMA) ? record : null
}

/** The saved session (`meta` / `session`), or `null`. Not filtered by owner: the caller compares it. */
export async function readSessionRecord(storage: OfflineStorage = indexedDbOfflineStorage): Promise<OfflineSessionRecord | null> {
  return storage.getRecord<OfflineSessionRecord>('meta', 'session')
}

export async function saveSessionRecord(
  record: OfflineSessionRecord,
  storage: OfflineStorage = indexedDbOfflineStorage
): Promise<boolean> {
  return storage.putRecord('meta', record)
}

/** Saves one page of the catalog of a store (one transaction). */
export async function saveCatalogPage(
  products: OfflineCatalogProduct[],
  storage: OfflineStorage = indexedDbOfflineStorage
): Promise<boolean> {
  if (products.length === 0) {
    return true
  }

  const saved = await storage.putRecords('catalog', products)

  // The in-memory copy of the search (`catalog-memory`) is now old, whether the write worked or half worked.
  for (const storeId of new Set(products.map((product) => product.storeId))) {
    notifyOfflineCatalogChanged(storeId)
  }

  return saved
}

/** The saved catalog of a store (only records of `ownerId`), or `null` on failure. */
export async function readCatalogByStore(
  storeId: string,
  ownerId: string,
  storage: OfflineStorage = indexedDbOfflineStorage
): Promise<OfflineCatalogProduct[] | null> {
  const records = await storage.getCatalogByStore<OfflineCatalogProduct>(storeId)

  if (!records) {
    return null
  }

  return records.filter((record) => record.ownerId === ownerId)
}

/**
 * Deletes everything saved for one store: its `kv` keys (one transaction) and its catalog (one transaction). Used when
 * access to it is lost. `assertCurrent` (it throws when a sign-out started or ended) is called before each step, so a
 * clearing that deleted the database in the middle does not get it created again by the next step.
 */
export async function clearStoreSnapshots(
  storeId: string,
  storage: OfflineStorage = indexedDbOfflineStorage,
  assertCurrent?: () => void
): Promise<boolean> {
  // Exact keys, and the methods prefix ends in `:`: a store id that is the start of another one (`s1` / `s10`)
  // must not take the other store's keys with it.
  const exactKeys = new Set([
    OFFLINE_KEYS.posStoreData(storeId),
    OFFLINE_KEYS.posTop(storeId),
    OFFLINE_KEYS.catalogMeta(storeId),
  ])
  const methodsPrefix = `pos:methods:${storeId}:`

  assertCurrent?.()

  const kvDeleted = await storage.deleteWhere('kv', (value) => {
    const key = (value as { key?: unknown }).key

    return typeof key === 'string' && (exactKeys.has(key) || key.startsWith(methodsPrefix))
  })

  assertCurrent?.()

  const catalogDeleted = await storage.deleteCatalogByStore(storeId)

  notifyOfflineCatalogChanged(storeId)

  return catalogDeleted && kvDeleted
}

/**
 * Signed-in person is `ownerId`: deletes every saved record (`meta`, `kv`, `catalog`) that belongs to someone else,
 * one transaction per object store. Their own records stay. The queue of sales is not touched (it keeps its own
 * `userId`).
 */
export async function clearSnapshotsIfOtherOwner(
  ownerId: string,
  storage: OfflineStorage = indexedDbOfflineStorage
): Promise<boolean> {
  const ofOtherOwner = (value: unknown) =>
    selectSnapshotsToDelete([value as { ownerId: string }], ownerId).length > 0
  let ok = true

  for (const store of ['meta', 'kv', 'catalog'] as const) {
    ok = (await storage.deleteWhere(store, ofOtherOwner)) && ok
  }

  notifyOfflineCatalogChanged(null)

  return ok
}
