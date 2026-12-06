'use client'

import {
  DELETE_DATABASE_TIMEOUT_MS,
  OFFLINE_DB_NAME,
  OFFLINE_DB_VERSION,
  OFFLINE_OPEN_TIMEOUT_MS,
} from '@/features/offline/constants/offline.constants'
import type { OfflineStorage, OfflineStoreName } from '@/features/offline/types/offline-storage-port.types'

/**
 * IndexedDB implementation of `OfflineStorage`: the database `lanzate_offline` (version 1) with the object stores
 * `meta` and `kv` (keyPath `key`) and `catalog` (keyPath `[storeId, productId]`, index `byStore`). Apart from the
 * queue of sales (`lanzate_pos`), on purpose: sign-out deletes this one and keeps that one.
 *
 * Nothing here throws: a failure is logged with `console.warn` and answers `null` / `false`, so an unavailable or
 * full IndexedDB (private mode, quota) never breaks the app.
 */

const BY_STORE_INDEX = 'byStore'

let cachedConnection: IDBDatabase | null = null
let pendingConnection: Promise<IDBDatabase> | null = null

function warn(action: string, error: unknown): void {
  console.warn(`[offline] storage: could not ${action}`, error)
}

function openConnection(): Promise<IDBDatabase> {
  if (cachedConnection) {
    return Promise.resolve(cachedConnection)
  }

  if (pendingConnection) {
    return pendingConnection
  }

  pendingConnection = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('indexedDB is not available'))

      return
    }

    // `indexedDB.open` can stay silent forever (a known Safari fault at start-up): give up, so nothing waits on it.
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      reject(new Error('indexedDB.open timed out'))
    }, OFFLINE_OPEN_TIMEOUT_MS)

    const request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result

      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' })
      }

      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv', { keyPath: 'key' })
      }

      if (!db.objectStoreNames.contains('catalog')) {
        const catalog = db.createObjectStore('catalog', { keyPath: ['storeId', 'productId'] })

        catalog.createIndex(BY_STORE_INDEX, 'storeId', { unique: false })
      }
    }

    request.onsuccess = () => {
      clearTimeout(timer)

      const db = request.result

      // It answered after we gave up: nobody is waiting for it, so do not keep the connection (it would block a delete).
      if (timedOut) {
        db.close()

        return
      }

      // Another tab (or `deleteDatabase`) wants this database: let go so it is not left `blocked`.
      db.onversionchange = () => {
        db.close()

        if (cachedConnection === db) {
          cachedConnection = null
        }
      }
      db.onclose = () => {
        if (cachedConnection === db) {
          cachedConnection = null
        }
      }

      cachedConnection = db
      resolve(db)
    }

    request.onerror = () => {
      clearTimeout(timer)
      reject(request.error ?? new Error('indexedDB.open failed'))
    }
    request.onblocked = () => {
      clearTimeout(timer)
      reject(new Error('indexedDB.open is blocked'))
    }
  }).finally(() => {
    pendingConnection = null
  })

  return pendingConnection
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    // Only `complete` and `abort`: while a request error bubbles up, `transaction.error` is still `null`; the abort
    // that follows carries the real one (`QuotaExceededError`, ...).
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('transaction aborted'))
  })
}

/** Opens a transaction; if the connection was closing (`InvalidStateError`), opens it again once. */
async function startTransaction(store: OfflineStoreName, mode: IDBTransactionMode): Promise<IDBTransaction> {
  const db = await openConnection()

  try {
    return db.transaction(store, mode)
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== 'InvalidStateError') {
      throw error
    }

    if (cachedConnection === db) {
      cachedConnection = null
    }

    return (await openConnection()).transaction(store, mode)
  }
}

async function readInStore<T>(store: OfflineStoreName, read: (objectStore: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const transaction = await startTransaction(store, 'readonly')

  return requestToPromise(read(transaction.objectStore(store)))
}

async function writeInStore(store: OfflineStoreName, write: (objectStore: IDBObjectStore) => void): Promise<void> {
  const transaction = await startTransaction(store, 'readwrite')
  const done = transactionDone(transaction)

  write(transaction.objectStore(store))
  await done
}

/**
 * One request to delete a database; closes our own connection first when it is `lanzate_offline`. While another
 * connection holds it (`blocked`) it keeps waiting, up to `DELETE_DATABASE_TIMEOUT_MS`: the request stays queued and
 * still completes when the other connection closes (`onversionchange`), so asking again would only pile up requests.
 */
function deleteDatabaseOnce(name: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(true)

      return
    }

    if (name === OFFLINE_DB_NAME && cachedConnection) {
      cachedConnection.close()
      cachedConnection = null
    }

    let finished = false
    const finish = (deleted: boolean) => {
      if (finished) {
        return
      }

      finished = true
      clearTimeout(timer)
      resolve(deleted)
    }
    const timer = setTimeout(() => {
      console.warn(`[offline] storage: ${name} stayed blocked`)
      finish(false)
    }, DELETE_DATABASE_TIMEOUT_MS)

    try {
      const request = indexedDB.deleteDatabase(name)

      request.onsuccess = () => finish(true)
      request.onerror = () => finish(false)
    } catch {
      finish(false)
    }
  })
}

/**
 * Deletes an IndexedDB database by name. `true` when gone or never there; `false` when it failed or stayed blocked
 * past `DELETE_DATABASE_TIMEOUT_MS` (the caller retries later). One request per call. Never throws.
 */
export async function deleteIndexedDatabase(name: string): Promise<boolean> {
  try {
    return await deleteDatabaseOnce(name)
  } catch (error) {
    warn(`delete ${name}`, error)

    return false
  }
}

export const indexedDbOfflineStorage: OfflineStorage = {
  async getRecord<T>(store: OfflineStoreName, key: IDBValidKey): Promise<T | null> {
    try {
      const result = await readInStore<unknown>(store, (objectStore) => objectStore.get(key))

      return (result ?? null) as T | null
    } catch (error) {
      warn(`read ${store}`, error)

      return null
    }
  },

  async putRecord(store, value) {
    try {
      await writeInStore(store, (objectStore) => {
        objectStore.put(value)
      })

      return true
    } catch (error) {
      warn(`write ${store}`, error)

      return false
    }
  },

  async putRecords(store, values) {
    try {
      await writeInStore(store, (objectStore) => {
        for (const value of values) {
          objectStore.put(value)
        }
      })

      return true
    } catch (error) {
      warn(`write many ${store}`, error)

      return false
    }
  },

  async deleteRecord(store, key) {
    try {
      await writeInStore(store, (objectStore) => {
        objectStore.delete(key)
      })

      return true
    } catch (error) {
      warn(`delete from ${store}`, error)

      return false
    }
  },

  async deleteRecords(store, keys) {
    try {
      await writeInStore(store, (objectStore) => {
        for (const key of keys) {
          objectStore.delete(key)
        }
      })

      return true
    } catch (error) {
      warn(`delete many from ${store}`, error)

      return false
    }
  },

  async deleteWhere(store, predicate) {
    try {
      await writeInStore(store, (objectStore) => {
        // Only the cursor's callbacks run inside the transaction (nothing else is awaited in it).
        objectStore.openCursor().onsuccess = (event) => {
          const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result

          if (cursor) {
            if (predicate(cursor.value)) {
              cursor.delete()
            }

            cursor.continue()
          }
        }
      })

      return true
    } catch (error) {
      warn(`delete some of ${store}`, error)

      return false
    }
  },

  async getAllRecords<T>(store: OfflineStoreName): Promise<T[] | null> {
    try {
      return await readInStore<T[]>(store, (objectStore) => objectStore.getAll() as IDBRequest<T[]>)
    } catch (error) {
      warn(`list ${store}`, error)

      return null
    }
  },

  async getCatalogByStore<T>(storeId: string): Promise<T[] | null> {
    try {
      return await readInStore<T[]>(
        'catalog',
        (objectStore) => objectStore.index(BY_STORE_INDEX).getAll(storeId) as IDBRequest<T[]>
      )
    } catch (error) {
      warn('read the catalog', error)

      return null
    }
  },

  async getCatalogKeysByStore(storeId) {
    try {
      return await readInStore<IDBValidKey[]>('catalog', (objectStore) => objectStore.index(BY_STORE_INDEX).getAllKeys(storeId))
    } catch (error) {
      warn('list the catalog keys of a store', error)

      return null
    }
  },

  async deleteCatalogByStore(storeId) {
    try {
      await writeInStore('catalog', (objectStore) => {
        objectStore.index(BY_STORE_INDEX).openKeyCursor(IDBKeyRange.only(storeId)).onsuccess = (event) => {
          const cursor = (event.target as IDBRequest<IDBCursor | null>).result

          if (cursor) {
            objectStore.delete(cursor.primaryKey)
            cursor.continue()
          }
        }
      })

      return true
    } catch (error) {
      warn('delete the catalog of a store', error)

      return false
    }
  },

  async deleteDatabase() {
    return deleteIndexedDatabase(OFFLINE_DB_NAME)
  },
}
