'use client'

import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'


import {
  HEALTH_CHECK_INTERVAL_MS,
  HEALTH_CHECK_PATH,
  HEALTH_CHECK_TIMEOUT_MS,
} from '@/features/offline/constants/offline.constants'
import type { ConnectivityState, ConnectivityStatus } from '@/features/offline/types/connectivity.types'
import { decideConnectivity } from '@/features/offline/utils/decide-connectivity'

import type { ReactNode } from 'react'

export const ConnectivityContext = createContext<ConnectivityState | null>(null)

/** `HEAD /api/health` with a time limit: `true` only when the server answered with a success status. */
async function pingServer(): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS)

  try {
    const response = await fetch(HEALTH_CHECK_PATH, { method: 'HEAD', cache: 'no-store', signal: controller.signal })

    return response.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/**
 * ConnectivityProvider
 *
 * One source for "is there a connection?" in the private area (spec 4.10). The state starts `online` (what the
 * server rendered, so hydration never begins with a false "no connection") and is checked on mount, on the
 * `online` / `offline` events, when the tab regains focus, and every `HEALTH_CHECK_INTERVAL_MS` while the state is
 * not `online` or the queue provider says something waits to be uploaded.
 */
export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ConnectivityStatus>('online')
  const [watchActive, setWatchActive] = useState(false)
  const statusRef = useRef<ConnectivityStatus>('online')
  const mountedRef = useRef(true)
  const inFlightRef = useRef<Promise<ConnectivityStatus> | null>(null)

  const apply = useCallback((next: ConnectivityStatus) => {
    statusRef.current = next
    if (mountedRef.current) {
      setStatus(next)
    }
  }, [])

  const checkNow = useCallback((): Promise<ConnectivityStatus> => {
    // Overlapping checks (focus + online event) share one ping.
    if (inFlightRef.current) {
      return inFlightRef.current
    }

    const run = (async () => {
      let next: ConnectivityStatus

      if (navigator.onLine) {
        const pingOk = await pingServer()
        // The `offline` event may have arrived while the ping was in flight: decide with what the browser says now.
        next = decideConnectivity({ onLine: navigator.onLine, pingOk })
      } else {
        next = decideConnectivity({ onLine: false, pingOk: false })
      }

      apply(next)

      return next
    })().finally(() => {
      inFlightRef.current = null
    })

    inFlightRef.current = run

    return run
  }, [apply])

  useEffect(() => {
    mountedRef.current = true
    void checkNow()

    const handleOffline = () => apply('offline')
    const handleOnline = () => void checkNow()
    const handleFocus = () => void checkNow()

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    window.addEventListener('focus', handleFocus)

    return () => {
      mountedRef.current = false
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('focus', handleFocus)
    }
  }, [apply, checkNow])

  const shouldPoll = status !== 'online' || watchActive

  useEffect(() => {
    if (!shouldPoll) {
      return
    }

    const interval = setInterval(() => void checkNow(), HEALTH_CHECK_INTERVAL_MS)

    return () => clearInterval(interval)
  }, [shouldPoll, checkNow])

  const value = useMemo<ConnectivityState>(
    () => ({ status, isOnline: status === 'online', checkNow, setWatchActive }),
    [status, checkNow]
  )

  return <ConnectivityContext.Provider value={value}>{children}</ConnectivityContext.Provider>
}
