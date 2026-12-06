import type {
  ServiceWorkerMessage,
  ServiceWorkerResponseMap,
} from '@/features/offline/types/service-worker.types'

const MESSAGE_TIMEOUT_MS = 15_000

/**
 * Sends a message to the active service worker and waits for its answer (`MessageChannel`). Resolves `null` when
 * there is no active worker, no answer in time, or the worker reported an error: callers treat it as "not done".
 * `shouldSend` is checked right before posting (after the possible wait for the worker): `false` drops the message.
 */
export async function sendServiceWorkerMessage<T extends ServiceWorkerMessage>(
  message: T,
  options: { shouldSend?: () => boolean } = {}
): Promise<ServiceWorkerResponseMap[T['type']] | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null
  }

  try {
    // `ready` never settles when nothing is registered (login page, development), and would answer much later,
    // after a worker shows up in this same tab: with `CLEAR_DOCS` that would wipe the pages of the next session.
    if (!(await navigator.serviceWorker.getRegistration())) {
      return null
    }

    const registration = await navigator.serviceWorker.ready
    const worker = registration.active

    if (!worker) {
      return null
    }

    if (options.shouldSend && !options.shouldSend()) {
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
