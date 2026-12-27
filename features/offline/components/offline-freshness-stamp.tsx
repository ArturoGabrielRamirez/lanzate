'use client'

import { useEffect } from 'react'

import { setOfflineFreshnessFromServeInfo } from '@/features/offline/utils/offline-freshness-store'
import { readServeInfo } from '@/features/offline/utils/read-serve-info'
import { splitLocalePath } from '@/features/offline/utils/sw-routing'

/**
 * OfflineFreshnessStamp
 *
 * Mounted once inside `PrivateShell`; renders nothing. On hydration it asks the service worker, once, whether the
 * document this tab loaded was served from the saved copy (`GET_SERVE_INFO`) and publishes the answer together with
 * the path of that document (`useOfflineFreshness`). It does not compare clocks. Only the first document can be a
 * copy: `SavedCopyBanner` shows it only on that path and drops the answer when it goes away with a client navigation.
 * (It does not read the router: this file is part of the shell and the shell test mocks `next/navigation`.)
 */
export function OfflineFreshnessStamp() {
  useEffect(() => {
    let cancelled = false
    const documentPath = splitLocalePath(window.location.pathname).path

    void readServeInfo()
      .then((info) => {
        if (!cancelled) {
          setOfflineFreshnessFromServeInfo(info, documentPath)
        }
      })
      .catch(() => {
        // Not a copy: no strip.
      })

    return () => {
      cancelled = true
    }
  }, [])

  return null
}
