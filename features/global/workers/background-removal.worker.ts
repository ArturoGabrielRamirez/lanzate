/// <reference lib="webworker" />

import type {
  BackgroundRemovalWorkerMessage,
  BackgroundRemovalWorkerRequest,
} from '@/features/global/types/background-removal-worker.types'

/**
 * Runs @imgly/background-removal away from the page: its inference is single-threaded WebAssembly
 * that keeps the thread busy for seconds, which froze the spinner and the progress bar when it ran
 * in the page itself.
 */
function reply(message: BackgroundRemovalWorkerMessage) {
  self.postMessage(message)
}

self.onmessage = async (event: MessageEvent<BackgroundRemovalWorkerRequest>) => {
  try {
    const { removeBackground } = await import('@imgly/background-removal')

    const blob = await removeBackground(event.data.file, {
      progress: (key, current, total) => reply({ type: 'progress', key, current, total }),
    })

    reply({ type: 'done', blob })
  } catch (err) {
    reply({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
