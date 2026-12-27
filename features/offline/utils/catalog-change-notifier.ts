/**
 * Tells whoever keeps a copy of the saved catalog in memory (`catalog-memory`) that the catalog on the device
 * changed (a page was saved, a store was cleared, everything was deleted). A tiny registry so the data layer that
 * writes does not import the one that reads (no import cycle). Module state: one per tab.
 */

type CatalogChangeListener = (storeId: string | null) => void

const listeners = new Set<CatalogChangeListener>()

/** Subscribes; returns the function that unsubscribes. */
export function onOfflineCatalogChanged(listener: CatalogChangeListener): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

/** The catalog of `storeId` changed on the device; `null` means every store (the whole database was cleared). */
export function notifyOfflineCatalogChanged(storeId: string | null = null): void {
  for (const listener of listeners) {
    listener(storeId)
  }
}
