import { sendServiceWorkerMessage } from '@/features/offline/utils/send-service-worker-message'

export interface ClearOfflineDataOptions {
  /**
   * Keep the queue of sales waiting to upload (`lanzate_pos`). Defaults to `true`, the safe value: only a deleted
   * account passes `false` (stage 5). Stage 2b has nothing to clear in the queue; stages 3 and 5 add IndexedDB,
   * `localStorage` and the rest of the paths.
   */
  keepQueue?: boolean
  /** Checked right before the message reaches the worker; `false` drops it (the person signed in meanwhile). */
  shouldSend?: () => boolean
}

export interface ClearOfflineDataResult {
  keepQueue: boolean
  /** Names of the steps that failed (each step is independent: one failing does not stop the others). */
  failedSteps: string[]
}

/**
 * Clears what this device saved for the signed-in person. Minimal version of stage 2b: asks the service worker to
 * empty the saved pages (`CLEAR_DOCS`, unconditional and idempotent). Never throws.
 */
export async function clearOfflineData(options: ClearOfflineDataOptions = {}): Promise<ClearOfflineDataResult> {
  const keepQueue = options.keepQueue ?? true
  const failedSteps: string[] = []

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

  return { keepQueue, failedSteps }
}
