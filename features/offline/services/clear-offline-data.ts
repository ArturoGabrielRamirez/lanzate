import { OFFLINE_DB_NAME } from '@/features/offline/constants/offline.constants'
import { deleteIndexedDatabase } from '@/features/offline/data/offline-storage.data'
import { notifyOfflineCatalogChanged } from '@/features/offline/utils/catalog-change-notifier'
import { listClearTargets } from '@/features/offline/utils/list-clear-targets'
import { markOfflineClosed, markOfflineClosing } from '@/features/offline/utils/offline-lifecycle'
import { sendServiceWorkerMessage } from '@/features/offline/utils/send-service-worker-message'

export interface ClearOfflineDataOptions {
  /**
   * Keep the queue of sales waiting to upload (`lanzate_pos`). Defaults to `true`, the safe value: only a deleted
   * account passes `false` (stage 5). `lanzate_pos` is never touched while this is `true`.
   */
  keepQueue?: boolean
  /** Checked right before each step that destroys something; `false` drops it (the person signed in meanwhile). */
  shouldSend?: () => boolean
}

export interface ClearOfflineDataResult {
  keepQueue: boolean
  /** Names of the steps that failed (each step is independent: one failing does not stop the others). */
  failedSteps: string[]
}

function listLocalStorageKeys(): string[] {
  const keys: string[] = []

  // No `localStorage` (a worker, a server render): there is nothing to clear.
  if (typeof localStorage === 'undefined') {
    return keys
  }

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)

    if (key !== null) {
      keys.push(key)
    }
  }

  return keys
}

/**
 * Clears what this device saved for the signed-in person, in this order:
 * 1. `markOfflineClosing()`: raises the epoch so a preload (or "on the way" write) in flight discards what it brings;
 * 2. `CLEAR_DOCS` to the service worker (unconditional and idempotent);
 * 3. the IndexedDB `lanzate_offline` (one request, it waits while another tab lets go of it; if it stays blocked the step fails and the next visit to a
 *    public page, where `OfflineSessionWatcher` runs this again, retries), the `pos:*` keys of `localStorage` and, only with
 *    `keepQueue: false`, the queue `lanzate_pos`;
 * 4. `markOfflineClosed()`: raises the epoch again and tells the other tabs (also covers a preload that started
 *    during the clearing).
 *
 * The steps are independent (one failing does not stop the others); each failure is logged with `console.warn` and
 * named in `failedSteps`.
 * Never throws. Never touches `lanzate_pos` unless `keepQueue` is `false`.
 */
export async function clearOfflineData(options: ClearOfflineDataOptions = {}): Promise<ClearOfflineDataResult> {
  const keepQueue = options.keepQueue ?? true
  const failedSteps: string[] = []
  const mayDestroy = () => (options.shouldSend ? options.shouldSend() : true)

  try {
    markOfflineClosing()
  } catch (error) {
    console.warn('[offline] could not mark the clearing', error)
  }

  try {
    try {
      // `null` means "not done" (no worker, no answer, worker error, or `shouldSend` said no). It is reported as a
      // failed step even when there is simply no worker: nothing to clear then, and the warning is harmless.
      const answer = await sendServiceWorkerMessage({ type: 'CLEAR_DOCS' }, { shouldSend: options.shouldSend })

      if (answer === null) {
        failedSteps.push('CLEAR_DOCS')
      }
    } catch (error) {
      failedSteps.push('CLEAR_DOCS')
      console.warn('[offline] could not clear the saved pages', error)
    }

    if (mayDestroy()) {
      let localStorageKeys: string[] = []

      try {
        localStorageKeys = listLocalStorageKeys()
      } catch (error) {
        failedSteps.push('LOCAL_STORAGE')
        console.warn('[offline] could not read localStorage', error)
      }

      const targets = listClearTargets({ keepQueue, offlineDbName: OFFLINE_DB_NAME, localStorageKeys })

      for (const name of targets.databases) {
        try {
          if (!(await deleteIndexedDatabase(name))) {
            failedSteps.push(`DELETE_DB:${name}`)
          }
        } catch (error) {
          failedSteps.push(`DELETE_DB:${name}`)
          console.warn(`[offline] could not delete ${name}`, error)
        }
      }

      try {
        for (const key of targets.localStorageKeys) {
          localStorage.removeItem(key)
        }
      } catch (error) {
        failedSteps.push('LOCAL_STORAGE')
        console.warn('[offline] could not clear localStorage', error)
      }
    }
  } finally {
    // The search keeps the catalog in memory: after a clearing it must read the device again.
    notifyOfflineCatalogChanged(null)

    try {
      markOfflineClosed()
    } catch (error) {
      console.warn('[offline] could not close the clearing', error)
    }
  }

  return { keepQueue, failedSteps }
}
