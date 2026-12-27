import type { ServeInfo } from '@/features/offline/utils/read-serve-info'

/**
 * What the first document of this tab is: a saved copy or the server's answer. A tiny external store (read with
 * `useSyncExternalStore`) so `OfflineFreshnessStamp`, which has no props and renders nothing, can hand the answer to
 * the strips that the two home pages mount.
 */
export interface OfflineFreshness {
  /** The screen on display is the copy saved on the device. */
  isDocumentFromCache: boolean
  /** Device time at which the copy was saved (ISO), `null` when unknown or not a copy. */
  savedAt: string | null
  /** Path (without locale) of that first document: the strip only belongs to that page. */
  documentPath: string | null
}

const NOT_A_COPY: OfflineFreshness = { isDocumentFromCache: false, savedAt: null, documentPath: null }

let current: OfflineFreshness = NOT_A_COPY
const listeners = new Set<() => void>()

function emit(next: OfflineFreshness): void {
  if (
    next.isDocumentFromCache === current.isDocumentFromCache &&
    next.savedAt === current.savedAt &&
    next.documentPath === current.documentPath
  ) {
    return
  }

  current = next
  listeners.forEach((listener) => listener())
}

export function getOfflineFreshness(): OfflineFreshness {
  return current
}

export function subscribeOfflineFreshness(listener: () => void): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

export function setOfflineFreshnessFromServeInfo(info: ServeInfo, documentPath: string): void {
  emit(info.fromCache ? { isDocumentFromCache: true, savedAt: info.savedAt, documentPath } : NOT_A_COPY)
}

/** The copy is no longer on screen (the strip was unmounted by a client navigation): the next page came from the server. */
export function clearOfflineFreshness(): void {
  emit(NOT_A_COPY)
}
