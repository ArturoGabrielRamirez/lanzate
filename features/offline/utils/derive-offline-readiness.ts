import type {
  OfflinePreloadStatus,
  OfflineSessionRecord,
} from '@/features/offline/types/offline-storage.types'

/** `ready`: everything the person can sell in is saved. `preparing`: the first preload has not finished. `notReady`: something is missing. */
export type OfflineReadinessState = 'ready' | 'preparing' | 'notReady'

export interface OfflineReadiness {
  state: OfflineReadinessState
  /** Names of the stores whose catalog (or other part) is not completely saved. */
  missingStoreNames: string[]
  /** ISO moment the last preload finished, or `null`. */
  savedAt: string | null
}

/**
 * "Ready to work without a connection" for the status panel: from the saved session (which stores can sell) and the
 * result of the last preload. A store that can sell is complete when the preload saved it without a reason attached
 * (`saveData`, `error`, `access`, `closing` all mean part of it is missing).
 */
export function deriveOfflineReadiness(
  session: Pick<OfflineSessionRecord, 'stores'> | null,
  preload: OfflinePreloadStatus | null,
  online: boolean
): OfflineReadiness {
  if (!session || !preload) {
    return { state: online ? 'preparing' : 'notReady', missingStoreNames: [], savedAt: null }
  }

  const missingStoreNames = session.stores
    .filter((store) => store.canSell)
    .filter((store) => {
      const result = preload.stores[store.id]

      return !result || result.status !== 'ok' || Boolean(result.reason)
    })
    .map((store) => store.name)

  return {
    state: missingStoreNames.length === 0 ? 'ready' : 'notReady',
    missingStoreNames,
    savedAt: preload.finishedAt,
  }
}
