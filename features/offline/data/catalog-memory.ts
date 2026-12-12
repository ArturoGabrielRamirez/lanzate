'use client'

import { CATALOG_MEMORY_TTL_MS } from '@/features/offline/constants/offline.constants'
import { readCatalogByStore } from '@/features/offline/data/offline-snapshots.data'
import { indexedDbOfflineStorage } from '@/features/offline/data/offline-storage.data'
import type { OfflineStorage } from '@/features/offline/types/offline-storage-port.types'
import type { OfflineCatalogProduct } from '@/features/offline/types/offline-storage.types'
import { onOfflineCatalogChanged } from '@/features/offline/utils/catalog-change-notifier'

/**
 * The saved catalog of a store, kept in memory (spec 4.6). A search runs on every keystroke, so the records are read
 * from IndexedDB once per store and kept here; the copy is dropped whenever the catalog is saved or cleared
 * (`notifyOfflineCatalogChanged`) and, as a safety net for a catalog saved by another tab, after
 * `CATALOG_MEMORY_TTL_MS`. A failed read is never kept.
 */

interface CatalogEntry {
  ownerId: string
  loadedAt: number
  products: OfflineCatalogProduct[]
}

const entries = new Map<string, CatalogEntry>()
/** Per store: raised on every change, so a read that was already running does not store what is now old. */
const generations = new Map<string, number>()
let allGeneration = 0

function generationOf(storeId: string): string {
  return `${allGeneration}:${generations.get(storeId) ?? 0}`
}

/** Drops the copy of one store (or of every store without an argument). */
export function invalidateOfflineCatalog(storeId?: string | null): void {
  if (storeId) {
    entries.delete(storeId)
    generations.set(storeId, (generations.get(storeId) ?? 0) + 1)

    return
  }

  entries.clear()
  allGeneration += 1
}

onOfflineCatalogChanged((storeId) => invalidateOfflineCatalog(storeId))

/**
 * The saved catalog of `storeId` for `ownerId`: from memory when it is there and fresh, else read once from the
 * device. `null` when the read failed. An empty array means nothing was saved for that store.
 */
export async function getOfflineCatalog(
  storeId: string,
  ownerId: string,
  options: { storage?: OfflineStorage; now?: () => number } = {}
): Promise<OfflineCatalogProduct[] | null> {
  const now = options.now ?? Date.now
  const cached = entries.get(storeId)

  if (cached && cached.ownerId === ownerId && now() - cached.loadedAt < CATALOG_MEMORY_TTL_MS) {
    return cached.products
  }

  const generation = generationOf(storeId)
  const products = await readCatalogByStore(storeId, ownerId, options.storage ?? indexedDbOfflineStorage)

  if (products && generation === generationOf(storeId)) {
    entries.set(storeId, { ownerId, loadedAt: now(), products })
  }

  return products
}
