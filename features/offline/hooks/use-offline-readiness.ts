'use client'

import { useCallback, useEffect, useState } from 'react'

import { OFFLINE_REFRESH_DONE_EVENT } from '@/features/offline/constants/offline.constants'
import { readSessionRecord, readSnapshot } from '@/features/offline/data/offline-snapshots.data'
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types'
import type { OfflinePreloadStatus, OfflineStoreAccess } from '@/features/offline/types/offline-storage.types'
import { deriveOfflineReadiness } from '@/features/offline/utils/derive-offline-readiness'
import type { OfflineReadiness } from '@/features/offline/utils/derive-offline-readiness'

export interface UseOfflineReadinessResult extends OfflineReadiness {
  /** Stores of the saved session (the panel needs the subdomain to link to an order). */
  stores: OfflineStoreAccess[]
}

/** Reads the saved session and the last preload result when `enabled` (the panel is open) and after each refresh. */
export function useOfflineReadiness(enabled: boolean, online: boolean): UseOfflineReadinessResult {
  const [result, setResult] = useState<UseOfflineReadinessResult>({
    state: online ? 'preparing' : 'notReady',
    missingStoreNames: [],
    savedAt: null,
    stores: [],
  })

  const read = useCallback(async () => {
    const session = await readSessionRecord()
    const preload = session ? await readSnapshot<OfflinePreloadStatus>(OFFLINE_KEYS.preloadStatus, session.ownerId) : null

    return { ...deriveOfflineReadiness(session, preload?.value ?? null, online), stores: session?.stores ?? [] }
  }, [online])

  useEffect(() => {
    if (!enabled) return

    let cancelled = false
    const run = () => {
      void read()
        .then((next) => {
          if (!cancelled) setResult(next)
        })
        .catch(() => undefined)
    }

    run()
    window.addEventListener(OFFLINE_REFRESH_DONE_EVENT, run)

    return () => {
      cancelled = true
      window.removeEventListener(OFFLINE_REFRESH_DONE_EVENT, run)
    }
  }, [enabled, read])

  return result
}
