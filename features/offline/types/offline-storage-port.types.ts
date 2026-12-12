/**
 * Port of the on-device storage (`lanzate_offline`). The IndexedDB implementation lives in
 * `features/offline/data/offline-storage.data.ts`; the tests and the preload use any object that has this shape
 * (an in-memory one in `__tests__/helpers/create-memory-offline-storage.ts`).
 *
 * Every method resolves (never throws): a failure answers `null` / `false` and is logged with `console.warn`.
 */

/** Object stores of `lanzate_offline`: `meta` and `kv` are keyed by `key`, `catalog` by `[storeId, productId]`. */
export type OfflineStoreName = 'meta' | 'kv' | 'catalog'

export interface OfflineStorage {
  /** The record with this key (`catalog`: `[storeId, productId]`), or `null` when missing or on failure. */
  getRecord<T>(store: OfflineStoreName, key: IDBValidKey): Promise<T | null>
  /** Saves one record. `false` on failure. */
  putRecord(store: OfflineStoreName, value: object): Promise<boolean>
  /** Saves many records in one transaction (a page of the catalog). `false` on failure. */
  putRecords(store: OfflineStoreName, values: object[]): Promise<boolean>
  deleteRecord(store: OfflineStoreName, key: IDBValidKey): Promise<boolean>
  /** Deletes many records in one transaction. `false` on failure. */
  deleteRecords(store: OfflineStoreName, keys: IDBValidKey[]): Promise<boolean>
  /** Deletes, in one transaction (a cursor, nothing is loaded at once), every record for which `predicate` is true. */
  deleteWhere(store: OfflineStoreName, predicate: (value: unknown) => boolean): Promise<boolean>
  /** Every record of the store, or `null` on failure. */
  getAllRecords<T>(store: OfflineStoreName): Promise<T[] | null>
  /** The `catalog` records of one store (index `byStore`), or `null` on failure. */
  getCatalogByStore<T>(storeId: string): Promise<T[] | null>
  /** The primary keys (`[storeId, productId]`) of the `catalog` records of one store, or `null` on failure. */
  getCatalogKeysByStore(storeId: string): Promise<IDBValidKey[] | null>
  /** Deletes the `catalog` records of one store. `false` on failure. */
  deleteCatalogByStore(storeId: string): Promise<boolean>
  /** Deletes the whole database. Retries when it stays `blocked`. `true` when gone (or never there). */
  deleteDatabase(): Promise<boolean>
}
