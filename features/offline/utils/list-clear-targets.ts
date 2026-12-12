import { POS_LOCAL_STORAGE_PREFIX } from '@/features/offline/constants/offline.constants'
import { OFFLINE_QUEUE_DB_NAME } from '@/features/sales/constants/offline-queue'

/**
 * What `clearOfflineData` removes from the device, as data (pure, so the "never touch `lanzate_pos` with
 * `keepQueue`" rule is tested without a browser).
 */
export interface ClearTargets {
  /** Names of the IndexedDB databases to delete. `lanzate_offline` always; `lanzate_pos` only without `keepQueue`. */
  databases: string[]
  /** `localStorage` keys to remove: those starting with `pos:`. */
  localStorageKeys: string[]
}

export function listClearTargets(input: {
  keepQueue: boolean
  offlineDbName: string
  localStorageKeys: readonly string[]
}): ClearTargets {
  const databases = [input.offlineDbName]

  if (!input.keepQueue) {
    databases.push(OFFLINE_QUEUE_DB_NAME)
  }

  return {
    databases,
    localStorageKeys: input.localStorageKeys.filter((key) => key.startsWith(POS_LOCAL_STORAGE_PREFIX)),
  }
}
