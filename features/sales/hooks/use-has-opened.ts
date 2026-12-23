'use client'

import { useState } from 'react'

/**
 * Use Has Opened
 *
 * Becomes `true` the first time `requested` is `true` and stays `true` from then on (a latch).
 * For lazy components that keep state while closed (the checkout success overlay, the drawers):
 * they mount on the first request and are never unmounted afterwards.
 *
 * Derived during render (not in an effect) so the component mounts in the same pass that
 * asks for it, with no extra frame.
 */
export function useHasOpened(requested: boolean): boolean {
  const [hasOpened, setHasOpened] = useState(requested)
  if (requested && !hasOpened) setHasOpened(true)
  return hasOpened || requested
}
