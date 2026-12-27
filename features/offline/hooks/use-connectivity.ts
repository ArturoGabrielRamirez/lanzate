'use client'

import { useContext, useSyncExternalStore } from 'react'

import { ConnectivityContext } from '@/features/offline/providers/connectivity-provider'
import type { ConnectivityState } from '@/features/offline/types/connectivity.types'

function subscribe(onChange: () => void): () => void {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)

  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

const NOOP_CHECK = async () => (navigator.onLine ? ('online' as const) : ('offline' as const))

/**
 * The connectivity state of the private area (`ConnectivityProvider`). Outside the provider (a page rendered on its
 * own, a test) it falls back to what the browser says (`navigator.onLine` and its events), so the callers never
 * need to know whether the provider is there. The server snapshot is `online`: hydration never starts from a false
 * "no connection".
 */
export function useConnectivity(): ConnectivityState {
  const fromProvider = useContext(ConnectivityContext)
  const browserOnLine = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true
  )

  if (fromProvider) {
    return fromProvider
  }

  return {
    status: browserOnLine ? 'online' : 'offline',
    isOnline: browserOnLine,
    checkNow: NOOP_CHECK,
    setWatchActive: () => undefined,
  }
}
