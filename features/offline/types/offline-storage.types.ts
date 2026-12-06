/**
 * Shapes stored on the device in the IndexedDB `lanzate_offline` (spec 3.2). Objects are stored as they are
 * (structured clone), one record per key. Nothing here is a secret: no cost, no customers, no payments.
 */
import type { OfflineLocale } from '@/features/offline/constants/offline.constants'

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
