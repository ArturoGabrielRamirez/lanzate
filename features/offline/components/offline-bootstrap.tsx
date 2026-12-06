'use client'

import { useLocale } from 'next-intl'
import { useEffect } from 'react'

import { getUserStoresAction } from '@/features/dashboard/actions/get-user-stores.action'
import { OFFLINE_MAX_PRELOAD_STORES, type OfflineLocale } from '@/features/offline/constants/offline.constants'
import {
  isServiceWorkerSupported,
  registerServiceWorker,
  unregisterServiceWorkerAndCaches,
} from '@/features/offline/utils/register-service-worker'
import { sendServiceWorkerMessage } from '@/features/offline/utils/send-service-worker-message'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'

/** Pages saved for offline use: the home of the owner and the home of each store they own (up to the cap). */
async function listPagesToPrecache(locale: string): Promise<string[]> {
  const urls = [`/${locale}/dashboard`]

  try {
    const result = await getUserStoresAction(OFFLINE_MAX_PRELOAD_STORES)

    if (!result.hasError && result.payload) {
      const owned = result.payload.stores.filter((store) => store.role === 'OWNER').slice(0, OFFLINE_MAX_PRELOAD_STORES)

      for (const store of owned) {
        urls.push(`/${locale}/stores/${store.subdomain}/operations`)
      }
    }
  } catch {
    // No connection or the server failed: the dashboard alone is still worth saving.
  }

  return urls
}

/**
 * OfflineBootstrap
 *
 * Mounted once inside `PrivateShell`; renders nothing. In production it registers the service worker, tells it
 * who owns the saved pages (`SET_OWNER`) and, with a connection, asks it to save the home pages. In development it
 * removes any service worker and `lanzate-*` cache left by a production run on the same origin.
 */
export function OfflineBootstrap() {
  const locale = useLocale()

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      void unregisterServiceWorkerAndCaches()

      return
    }

    if (!isServiceWorkerSupported()) {
      return
    }

    let cancelled = false
    let stopUpdateChecks: (() => void) | null = null

    const run = async () => {
      stopUpdateChecks = await registerServiceWorker()

      // The effect was cleaned up while registering: its cleanup already ran, so stop the checks here.
      if (cancelled) {
        stopUpdateChecks?.()

        return
      }

      // The "no connection" screen is static and needs neither owner nor stores: asked first, before anything that
      // can fail or hang. The worker also saves it at install; this covers an install that could not fetch it.
      if (navigator.onLine) {
        await sendServiceWorkerMessage({ type: 'PRECACHE_DOCS', urls: [`/${locale}/offline`] })
      }

      const ownerId = await getQueueOwnerId()

      if (cancelled || !ownerId) {
        return
      }

      const offlineLocale: OfflineLocale = locale === 'en' ? 'en' : 'es'

      await sendServiceWorkerMessage({ type: 'SET_OWNER', ownerId, locale: offlineLocale })

      if (cancelled || !navigator.onLine) {
        return
      }

      const urls = await listPagesToPrecache(locale)

      if (cancelled) {
        return
      }

      await sendServiceWorkerMessage({ type: 'PRECACHE_DOCS', urls })
    }

    void run().catch((error: unknown) => {
      console.warn('[offline] bootstrap failed', error)
    })

    return () => {
      cancelled = true
      stopUpdateChecks?.()
    }
  }, [locale])

  return null
}
