'use client'

import { useEffect, useState } from 'react'

/** Longest the browser may keep the callback waiting before running it anyway. */
const IDLE_TIMEOUT_MS = 2000
/** Fallback delay where `requestIdleCallback` does not exist (Safari). */
const FALLBACK_DELAY_MS = 200

/**
 * Use Deferred Ready
 *
 * Becomes `true` once `ready` is `true` AND the browser has an idle moment, and stays `true`
 * from then on (a latch: `ready` going back to `false` does not undo it). For work that must
 * not compete with what the screen needs to be usable, like the POS decorative widgets.
 */
export function useDeferredReady(ready: boolean): boolean {
  const [deferred, setDeferred] = useState(false)

  useEffect(() => {
    if (!ready || deferred) return

    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => setDeferred(true), { timeout: IDLE_TIMEOUT_MS })
      return () => window.cancelIdleCallback(id)
    }

    const id = window.setTimeout(() => setDeferred(true), FALLBACK_DELAY_MS)
    return () => window.clearTimeout(id)
  }, [ready, deferred])

  return deferred
}
