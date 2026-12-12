import { OFFLINE_CLOSING_TIMEOUT_MS, OFFLINE_LIFECYCLE_CHANNEL } from '@/features/offline/constants/offline.constants'

/**
 * Lifecycle of what the device saved around a sign-out (spec 4.5, "Cierre ordenado"). Cancellation is not a
 * transient flag but an **epoch**, an integer that only goes up:
 *
 * - `markOfflineClosing()` raises it (and tells the other tabs) when the clearing starts;
 * - `markOfflineClosed()` raises it again when the clearing ends (and tells the other tabs).
 *
 * A job (the preload, the "on the way" writes of the POS) captures the epoch before it starts, and compares it
 * with `isEpochCurrent` after every `await` and before every write. An action that comes back long after the
 * clearing ended sees another epoch and writes nothing. `isOfflineClosing()` (true between the two raises, with a
 * timeout in case the tab that was closing died) only stops a preload from **starting**; it cancels nothing.
 *
 * Module state: one per tab, which is what is wanted.
 */

type LifecycleMessage = 'closing' | 'closing-done'

let epoch = 0
let closingSince: number | null = null
let channel: BroadcastChannel | null = null
let channelTried = false

/** Opens the channel the first time anything here is used, so a tab that never clears still hears the others. */
function ensureChannel(): BroadcastChannel | null {
  if (channelTried) {
    return channel
  }

  channelTried = true

  try {
    if (typeof BroadcastChannel === 'undefined') {
      return null
    }

    channel = new BroadcastChannel(OFFLINE_LIFECYCLE_CHANNEL)
    channel.onmessage = (event: MessageEvent) => {
      if (event.data === 'closing') {
        epoch += 1
        closingSince = Date.now()
      } else if (event.data === 'closing-done') {
        epoch += 1
        closingSince = null
      }
    }
  } catch (error) {
    channel = null
    console.warn('[offline] lifecycle channel unavailable', error)
  }

  return channel
}

function broadcast(message: LifecycleMessage): void {
  try {
    ensureChannel()?.postMessage(message)
  } catch (error) {
    console.warn('[offline] could not tell the other tabs', error)
  }
}

/** The current epoch. A job keeps it and later asks `isEpochCurrent`. */
export function captureOfflineEpoch(): number {
  ensureChannel()

  return epoch
}

/** `true` while nothing has started or ended a clearing since `captured` was taken. */
export function isEpochCurrent(captured: number): boolean {
  ensureChannel()

  return captured === epoch
}

/** A clearing starts: raises the epoch and tells the other tabs. */
export function markOfflineClosing(): void {
  ensureChannel()
  epoch += 1
  closingSince = Date.now()
  broadcast('closing')
}

/** The clearing ended: raises the epoch again and tells the other tabs. */
export function markOfflineClosed(): void {
  ensureChannel()
  epoch += 1
  closingSince = null
  broadcast('closing-done')
}

/** `true` between `markOfflineClosing` and `markOfflineClosed`, up to `OFFLINE_CLOSING_TIMEOUT_MS`. */
export function isOfflineClosing(): boolean {
  ensureChannel()

  if (closingSince === null) {
    return false
  }

  if (Date.now() - closingSince >= OFFLINE_CLOSING_TIMEOUT_MS) {
    closingSince = null

    return false
  }

  return true
}

/** Clears the "closing" state of this tab without touching the epoch (a new owner starts working). */
export function resetOfflineClosing(): void {
  closingSince = null
}
