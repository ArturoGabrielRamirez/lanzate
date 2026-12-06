import type {
  ServiceWorkerMessage,
  ServiceWorkerResponseMap,
} from '@/features/offline/types/service-worker.types'

const MESSAGE_TIMEOUT_MS = 15_000

/**
 * Sends a message to the active service worker and waits for its answer (`MessageChannel`). Resolves `null` when
 * there is no active worker, no answer in time, or the worker reported an error: callers treat it as "not done".
 */
export async function sendServiceWorkerMessage<T extends ServiceWorkerMessage>(
  message: T
): Promise<ServiceWorkerResponseMap[T['type']] | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null
  }

  try {
    const registration = await navigator.serviceWorker.ready
    const worker = registration.active

    if (!worker) {
      return null
    }

    return await new Promise((resolve) => {
      const channel = new MessageChannel()
      const timer = window.setTimeout(() => resolve(null), MESSAGE_TIMEOUT_MS)

      channel.port1.onmessage = (event: MessageEvent) => {
        window.clearTimeout(timer)

        const data = event.data as { error?: boolean } | null

        resolve(data && data.error ? null : (data as ServiceWorkerResponseMap[T['type']]))
      }

      worker.postMessage(message, [channel.port2])
    })
  } catch {
    return null
  }
}
