import { sendServiceWorkerMessage } from '@/features/offline/utils/send-service-worker-message'

export interface ServeInfo {
  /** `true` when the service worker served this page's document from the saved copy (no network answer). */
  fromCache: boolean
  /** Device time at which that copy was saved (ISO), or `null` when unknown. */
  savedAt: string | null
}

const NOT_A_COPY: ServeInfo = { fromCache: false, savedAt: null }

/**
 * Asks the service worker (`GET_SERVE_INFO`) whether the document this tab loaded came from the saved copy. Never
 * compares clocks: a device clock set ahead would show the "saved copy" strip with a connection. Without a worker,
 * without an answer or with an answer that does not make sense, it is not a copy.
 */
export async function readServeInfo(): Promise<ServeInfo> {
  const answer = await sendServiceWorkerMessage({ type: 'GET_SERVE_INFO' })

  if (!answer || answer.fromCache !== true) {
    return NOT_A_COPY
  }

  return { fromCache: true, savedAt: typeof answer.savedAt === 'string' ? answer.savedAt : null }
}
