import type { OfflineStorage, OfflineStoreName } from '@/features/offline/types/offline-storage-port.types'

/**
 * In-memory `OfflineStorage` for the tests (no `fake-indexeddb`). Records are stored by a string version of their
 * key (`catalog`: `storeId|productId`) and cloned on the way in and out, like IndexedDB's structured clone.
 *
 * - `databaseDeleted` becomes `true` after `deleteDatabase()`; any write or delete after that sets `recreated`
 *   to `true` (what a late preload must never do: IndexedDB would open and create the database again) and the data starts again from empty.
 * - `failWrites(true)` makes every write answer `false`.
 */
export interface MemoryOfflineStorage extends OfflineStorage {
  databaseDeleted: boolean
  recreated: boolean
  writes: number
  failWrites(fail: boolean): void
  snapshot(store: OfflineStoreName): unknown[]
}

function keyToString(key: IDBValidKey): string {
  return Array.isArray(key) ? key.join('|') : String(key)
}

function recordKey(store: OfflineStoreName, value: object): string {
  const record = value as Record<string, unknown>

  return store === 'catalog' ? `${String(record.storeId)}|${String(record.productId)}` : String(record.key)
}

function clone<T>(value: T): T {
  return structuredClone(value)
}

export function createMemoryOfflineStorage(): MemoryOfflineStorage {
  const data: Record<OfflineStoreName, Map<string, object>> = { meta: new Map(), kv: new Map(), catalog: new Map() }
  let failing = false

  /** A write or a delete reaches a database that was deleted: IndexedDB would create it again, empty. */
  const touch = () => {
    if (storage.databaseDeleted) {
      storage.recreated = true
      storage.databaseDeleted = false
    }
  }

  const storage: MemoryOfflineStorage = {
    databaseDeleted: false,
    recreated: false,
    writes: 0,

    failWrites(fail) {
      failing = fail
    },

    snapshot(store) {
      return [...data[store].values()].map(clone)
    },

    async getRecord<T>(store: OfflineStoreName, key: IDBValidKey) {
      const found = data[store].get(keyToString(key))

      return found ? (clone(found) as T) : null
    },

    async putRecord(store, value) {
      return storage.putRecords(store, [value])
    },

    async putRecords(store, values) {
      if (failing) {
        return false
      }

      touch()

      for (const value of values) {
        data[store].set(recordKey(store, value), clone(value))
      }

      storage.writes += 1

      return true
    },

    async deleteRecord(store, key) {
      touch()
      data[store].delete(keyToString(key))

      return true
    },

    async deleteRecords(store, keys) {
      touch()

      for (const key of keys) {
        data[store].delete(keyToString(key))
      }

      return true
    },

    async deleteWhere(store, predicate) {
      touch()

      for (const [key, value] of [...data[store].entries()]) {
        if (predicate(clone(value))) {
          data[store].delete(key)
        }
      }

      return true
    },

    async getAllRecords<T>(store: OfflineStoreName) {
      return [...data[store].values()].map((value) => clone(value) as T)
    },

    async getCatalogByStore<T>(storeId: string) {
      return [...data.catalog.values()]
        .filter((value) => (value as { storeId: string }).storeId === storeId)
        .map((value) => clone(value) as T)
    },

    async getCatalogKeysByStore(storeId) {
      return [...data.catalog.values()]
        .filter((value) => (value as { storeId: string }).storeId === storeId)
        .map((value) => [(value as { storeId: string }).storeId, (value as { productId: string }).productId])
    },

    async deleteCatalogByStore(storeId) {
      touch()

      for (const [key, value] of [...data.catalog.entries()]) {
        if ((value as { storeId: string }).storeId === storeId) {
          data.catalog.delete(key)
        }
      }

      return true
    },

    async deleteDatabase() {
      for (const store of Object.values(data)) {
        store.clear()
      }

      storage.databaseDeleted = true

      return true
    },
  }

  return storage
}
