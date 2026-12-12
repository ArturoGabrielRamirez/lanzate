/**
 * Shapes stored on the device in the IndexedDB `lanzate_offline` (spec 3.2). Objects are stored as they are
 * (structured clone), one record per key. Nothing here is a secret: no cost, no customers, no payments.
 */
import type { OfflineLocale } from '@/features/offline/constants/offline.constants'
import type { PosBranch } from '@/features/sales/types/pos.types'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

/** Version of the shape of `value`. A record with another number is ignored (and replaced on the next preload). */
export const OFFLINE_SNAPSHOT_SCHEMA = 1

export interface OfflineStoreAccess {
  id: string
  subdomain: string
  name: string
  /** Owner of the store, or an employee. */
  role: 'OWNER' | 'EMPLOYEE'
  /** Passed `resolvePosStoreAccess` (can_create_orders, enabled, not closed): the POS can be opened for it. */
  canSell: boolean
}

/** Object store `meta` (keyPath 'key'): one record, key 'session'. */
export interface OfflineSessionRecord {
  key: 'session'
  /** Supabase auth user id (the same id the queue uses as `userId`). */
  ownerId: string
  email: string
  locale: OfflineLocale
  /** What the person could do the last time the server answered. Offline, this is who they are. */
  stores: OfflineStoreAccess[]
  /** Moment of the last answer of `getOfflineSessionAction`. */
  validatedAt: string
}

/** Answer of `getOfflineSessionAction` (the client adds `locale` and `validatedAt` when it saves the record). */
export interface OfflineSessionData {
  ownerId: string
  email: string
  stores: OfflineStoreAccess[]
  generatedAt: string
}

/** Object store `kv` (keyPath 'key'): small payloads. */
export interface OfflineSnapshotRecord<T> {
  /** See OFFLINE_KEYS below. */
  key: string
  ownerId: string
  schema: number
  /** ISO, shown as "updated X ago". */
  savedAt: string
  value: T
}

export const OFFLINE_KEYS = {
  /** PosStore[] */
  posStores: 'pos:stores',
  /** { branches, checkoutSettings, nextSaleNumber } */
  posStoreData: (storeId: string) => `pos:storeData:${storeId}`,
  /** BranchPaymentMethodRow[] */
  posMethods: (storeId: string, branchId: string) => `pos:methods:${storeId}:${branchId}`,
  /** PosTopProduct[] */
  posTop: (storeId: string) => `pos:top:${storeId}`,
  /** { productCount, complete } */
  catalogMeta: (storeId: string) => `catalog:meta:${storeId}`,
  /** Last preload result per store. */
  preloadStatus: 'preload:status',
  /** OfflineStoragePersistence: what `navigator.storage.persist()` answered (asked once). */
  storagePersist: 'storage:persist',
  /** Last uploaded items. */
  recentSynced: 'queue:recentSynced',
} as const

/** Object store `catalog` (keyPath ['storeId','productId'], index 'byStore' on storeId). One record per product. */
export interface OfflineCatalogProduct {
  storeId: string
  productId: string
  ownerId: string
  savedAt: string
  name: string
  imageUrl: string | null
  isDigital: boolean
  /** Product-level "track inventory" flag (the client combines it with the variant's through isStockTracked). */
  trackInventory: boolean
  /** The server orders `createdAt desc`. */
  createdAt: string
  /** Lowercase, no diacritics: name + sku + barcode of every variant. The only field the search reads. */
  searchText: string
  variants: Array<{
    id: string
    sku: string
    barcode: string | null
    /** List price. Campaign prices are not saved: the server evaluates them when the sale is uploaded. */
    price: number
    trackInventory: boolean
    label: string | null
    /** Sum of the quantity per active branch, at `savedAt`. Display only, never blocks a sale. */
    stockByBranch: Record<string, number>
  }>
}

/** Value of `kv` `catalog:meta:<storeId>`. */
export interface OfflineCatalogMeta {
  productCount: number
  /** `true` only when the last page was saved. */
  complete: boolean
}

/** What the preload did with one store. */
export interface OfflinePreloadStoreStatus {
  status: 'ok' | 'skipped'
  /** Products saved in the catalog (when it was downloaded). */
  productCount?: number
  /** Why it was skipped (or why only part was saved): `access`, `saveData`, `error`, `closing`. */
  reason?: string
}

/** Value of `kv` `preload:status`: the result of the last preload. */
export interface OfflinePreloadStatus {
  ownerId: string
  locale: OfflineLocale
  /** Sorted ids of the stores the session listed (the preload runs again when they change). */
  storeIds: string[]
  finishedAt: string
  stores: Record<string, OfflinePreloadStoreStatus>
}

/** Value of `kv` `pos:storeData:<storeId>`: the parts of `getPosStoreDataAction` that were answered. */
export interface OfflinePosStoreData {
  branches: PosBranch[] | null
  checkoutSettings: CheckoutSettingsRow | null
  nextSaleNumber: number | null
}

/** Result of the one-time `navigator.storage.persist()` request (value of `OFFLINE_KEYS.storagePersist`). */
export interface OfflineStoragePersistence {
  /** `true` when the browser promised not to evict the saved data. */
  persisted: boolean
  /** ISO moment of the request. */
  askedAt: string
}

/** One item that reached the server (value of `kv` `queue:recentSynced` is an array of these, newest first). */
export interface OfflineRecentSyncedItem {
  /** Queue id (= clientReferenceId of the sale or the shift operation). */
  id: string
  kind: 'sale' | 'cash-shift-operation'
  storeId: string | null
  /** Sale total, or the amount of a shift operation (counted cash of a close, opening none). */
  total: number | null
  /** Sale number given by the server (sales only). */
  saleNumber: number | null
  /** Server order id (sales only): the panel links to `/stores/<subdomain>/orders/<orderId>`. */
  orderId: string | null
  /** Which shift operation it was (shift operations only). */
  operationKind: 'open' | 'close' | 'income' | 'expense' | null
  /** ISO moment it was uploaded. */
  syncedAt: string
}
