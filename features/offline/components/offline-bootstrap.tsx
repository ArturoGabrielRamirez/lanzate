'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'

import { getOfflineSessionAction } from '@/features/offline/actions/get-offline-session.action'
import {
  OFFLINE_REFRESH_DONE_EVENT,
  OFFLINE_REFRESH_REQUEST_EVENT,
  PRELOAD_MAX_RETRIES,
  PRELOAD_RETRY_DELAY_MS,
} from '@/features/offline/constants/offline.constants'
import type { OfflineLocale } from '@/features/offline/constants/offline.constants'
import { clearSnapshotsIfOtherOwner } from '@/features/offline/data/offline-snapshots.data'
import { indexedDbOfflineStorage } from '@/features/offline/data/offline-storage.data'
import { useConnectivity } from '@/features/offline/hooks/use-connectivity'
import { useOfflineQueue } from '@/features/offline/hooks/use-offline-queue'
import { ensurePersistentStorage } from '@/features/offline/services/ensure-persistent-storage'
import { revalidateOfflineAccess } from '@/features/offline/services/revalidate-offline-access'
import { runOfflinePreload } from '@/features/offline/services/run-offline-preload'
import type { OfflinePreloadActions } from '@/features/offline/services/run-offline-preload'
import { hasServiceWorkerRegistration } from '@/features/offline/utils/has-service-worker-registration'
import { hasSupabaseSessionCookie } from '@/features/offline/utils/has-supabase-session-cookie'
import {
  isServiceWorkerSupported,
  registerServiceWorker,
  unregisterServiceWorkerAndCaches,
} from '@/features/offline/utils/register-service-worker'
import { sendServiceWorkerMessage } from '@/features/offline/utils/send-service-worker-message'
import type { ConnectionHints } from '@/features/offline/utils/should-run-preload'
import { getPosOfflineCatalogAction } from '@/features/sales/actions/get-pos-offline-catalog.action'
import { getPosStartupAction } from '@/features/sales/actions/get-pos-startup.action'
import { getPosStoreDataAction } from '@/features/sales/actions/get-pos-store-data.action'
import { getTopProductsAction } from '@/features/sales/actions/get-top-products.action'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import { readRememberedPosStoreId } from '@/features/sales/utils/pos-store-memory'

const REVALIDATION_THROTTLE_MS = 5 * 60 * 1000

const preloadActions: OfflinePreloadActions = {
  getOfflineSession: () => getOfflineSessionAction(),
  getPosStartup: (input) => getPosStartupAction(input),
  getPosStoreData: (input) => getPosStoreDataAction(input),
  getTopProducts: (storeId) => getTopProductsAction(storeId),
  getPosOfflineCatalog: (input) => getPosOfflineCatalogAction(input),
}

function readConnectionHints(): ConnectionHints | null {
  const connection = (navigator as Navigator & { connection?: ConnectionHints }).connection

  return connection ? { saveData: connection.saveData, effectiveType: connection.effectiveType } : null
}

/**
 * OfflineBootstrap
 *
 * Mounted once inside `PrivateShell`; renders nothing. In production it registers the service worker, works out who
 * the person is (`getQueueOwnerId`, which also works without a connection), deletes what the device saved for
 * someone else, tells the worker who owns the saved pages (`SET_OWNER`) and, with a connection, runs the preload
 * (session, pages, stores, payment methods, top products and the catalog). It asks for persistent storage once (the answer is saved),
 * before the first save. In development it removes any service worker and `lanzate-*` cache left by a production
 * run on the same origin.
 *
 * Every step is inside a `try/catch` that does not throw: a failing IndexedDB never breaks the app.
 */
export function OfflineBootstrap() {
  const locale = useLocale()
  const t = useTranslations('offline.session')
  const { status: connectivity } = useConnectivity()
  const { markNeedsLogin, clearNeedsLogin } = useOfflineQueue()
  // The effect below owns the revalidation and the preload; these refs let the connectivity and the queue reach them
  // without restarting it.
  const onBackOnlineRef = useRef<(() => void) | null>(null)
  const markNeedsLoginRef = useRef(markNeedsLogin)
  const previousConnectivityRef = useRef(connectivity)

  const clearNeedsLoginRef = useRef(clearNeedsLogin)

  useEffect(() => {
    markNeedsLoginRef.current = markNeedsLogin
    clearNeedsLoginRef.current = clearNeedsLogin
  }, [markNeedsLogin, clearNeedsLogin])

  // The network came back (the ping answered after `offline` or `unreachable`): revalidate and preload now.
  useEffect(() => {
    const previous = previousConnectivityRef.current
    previousConnectivityRef.current = connectivity

    if (previous !== 'online' && connectivity === 'online') {
      onBackOnlineRef.current?.()
    }
  }, [connectivity])

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      void unregisterServiceWorkerAndCaches()

      return
    }

    let cancelled = false
    let stopUpdateChecks: (() => void) | null = null
    let ownerId: string | null = null
    let ownerSetup: Promise<boolean> | null = null
    let preloading = false
    let retries = 0
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let lastRevalidation = 0
    let expiredShown = false
    let inFlight: Promise<void> | null = null
    let pendingForce = false
    const offlineLocale: OfflineLocale = locale === 'en' ? 'en' : 'es'

    /**
     * Works out who the person is, deletes what the device saved for someone else and tells the worker who owns the
     * saved pages. Once per owner; `false` (nobody signed in, or still unknown) is tried again on the next call.
     */
    const setupOwner = (): Promise<boolean> => {
      if (!ownerSetup) {
        ownerSetup = (async () => {
          const resolved = await getQueueOwnerId()

          if (cancelled || !resolved) {
            return false
          }

          // What the device saved for someone else goes away (the queue of sales stays: it keeps its own `userId`).
          await clearSnapshotsIfOtherOwner(resolved)
          await sendServiceWorkerMessage({ type: 'SET_OWNER', ownerId: resolved, locale: offlineLocale })

          if (cancelled) {
            return false
          }

          ownerId = resolved

          return true
        })().then((ready) => {
          if (!ready) {
            ownerSetup = null
          }

          return ready
        })
      }

      return ownerSetup
    }

    // A preload cut by a sign-out is tried again a little later (the person may have signed in again).
    const scheduleRetry = () => {
      if (cancelled || retryTimer || retries >= PRELOAD_MAX_RETRIES) {
        return
      }

      retries += 1
      ownerId = null
      ownerSetup = null
      retryTimer = setTimeout(() => {
        retryTimer = null
        void preload()
      }, PRELOAD_RETRY_DELAY_MS)
    }

    const preload = async (force = false) => {
      if (cancelled || preloading || !navigator.onLine) {
        return
      }

      preloading = true

      try {
        // Without an owner yet (the token was expired and slow the first time) this asks again.
        if (!(await setupOwner()) || !ownerId) {
          return
        }

        // Once, before the first big save: the browser decides about eviction from the first write on.
        await ensurePersistentStorage(ownerId, indexedDbOfflineStorage)

        const result = await runOfflinePreload({
          locale: offlineLocale,
          expectedOwnerId: ownerId,
          rememberedStoreId: readRememberedPosStoreId(ownerId),
          storage: indexedDbOfflineStorage,
          actions: preloadActions,
          sendMessage: (message) => sendServiceWorkerMessage(message),
          hasServiceWorker: hasServiceWorkerRegistration,
          connection: readConnectionHints(),
          hasSession: () => hasSupabaseSessionCookie(document.cookie),
          force,
        })

        if ((result.status === 'skipped' && result.reason === 'closing') || result.status === 'aborted') {
          scheduleRetry()
        }
      } catch (error) {
        console.warn('[offline] preload failed', error)
      } finally {
        preloading = false
      }
    }

    const runRevalidateAndPreload = async (force: boolean) => {
      if (cancelled || !navigator.onLine) return

      // The throttle only applies to focus and visibilitychange; `online` always revalidates.
      if (!force && Date.now() - lastRevalidation < REVALIDATION_THROTTLE_MS) {
        await preload()
        return
      }

      let expiredThisRun = false

      try {
        const outcome = await revalidateOfflineAccess({
          locale: offlineLocale,
          onAccessLost: (stores) => {
            if (cancelled) return
            toast.error(t('accessLost', { store: stores.map((store) => store.name).join(', ') }))
          },
          onExpired: () => {
            // Always: the indicator says the session is gone (and what waits for it) until a sign-in clears it.
            expiredThisRun = true
            markNeedsLoginRef.current()
            // Once per mount: the person already knows after the first notice.
            if (cancelled || expiredShown) return
            expiredShown = true
            toast.error(t('expired'))
          },
          // A new store or a regained `canSell` is already in the saved session: the preload below notices it by itself.
          onStoresChanged: () => undefined,
        })

        // Unmounted while waiting: no throttle, no preload.
        if (cancelled) return

        // Only a server reply starts the throttle: a failed attempt must not delay the next one.
        if (outcome === 'answered') {
          lastRevalidation = Date.now()
          // The session answered well this time (signed in again, maybe in another tab): the mark goes away.
          if (!expiredThisRun) clearNeedsLoginRef.current()
        }
      } catch (error) {
        console.warn('[offline] access revalidation failed', error)
      }

      // Always, not only on changes: the preload decides by itself whether it is time (it used to run on `online`).
      await preload()
    }

    // One revalidation + preload at a time: focus and visibilitychange fire together and must not duplicate the work.
    const runWithPending = async (force: boolean) => {
      await runRevalidateAndPreload(force)

      // Any number of `online` events during the run produce ONE extra forced pass, not one each.
      if (pendingForce && !cancelled) {
        pendingForce = false
        await runRevalidateAndPreload(true)
      }
    }

    const revalidateAndPreload = (force = false): Promise<void> => {
      if (inFlight) {
        // `online` after a failed attempt must still revalidate once the current run ends.
        if (force) pendingForce = true

        return inFlight
      }

      pendingForce = false

      const current: Promise<void> = runWithPending(force).finally(() => {
        if (inFlight === current) inFlight = null
      })
      inFlight = current

      return current
    }

    // The network came back (the connectivity provider, not the bare `online` event) or the private app regained
    // focus: coming back always revalidates, the others are throttled.
    const onOnline = () => void revalidateAndPreload(true)
    onBackOnlineRef.current = onOnline
    const onFocus = () => {
      if (document.visibilityState === 'visible') void revalidateAndPreload()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void revalidateAndPreload()
    }

    // The status panel's "Actualizar": the preload now, ignoring the 6 h rule, and the answer to its spinner.
    const onRefreshRequest = () => {
      void preload(true).finally(() => window.dispatchEvent(new Event(OFFLINE_REFRESH_DONE_EVENT)))
    }

    // Registered first: it must work even if the owner could not be worked out yet.
    window.addEventListener(OFFLINE_REFRESH_REQUEST_EVENT, onRefreshRequest)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibilityChange)

    const run = async () => {
      if (isServiceWorkerSupported()) {
        stopUpdateChecks = await registerServiceWorker()

        // The effect was cleaned up while registering: its cleanup already ran, so stop the checks here.
        if (cancelled) {
          stopUpdateChecks?.()

          return
        }

        // The "no connection" screen is static and needs neither owner nor stores: asked first, before anything
        // that can fail or hang. The worker also saves it at install; this covers an install that could not fetch it.
        if (navigator.onLine) {
          await sendServiceWorkerMessage({ type: 'PRECACHE_DOCS', urls: [`/${offlineLocale}/offline`] })
        }
      }

      if (cancelled || !(await setupOwner())) {
        return
      }

      // Revalidates first (the preload then works with the access the server just confirmed) and preloads once.
      void revalidateAndPreload()
    }

    void run().catch((error: unknown) => {
      console.warn('[offline] bootstrap failed', error)
    })

    return () => {
      cancelled = true
      onBackOnlineRef.current = null
      window.removeEventListener(OFFLINE_REFRESH_REQUEST_EVENT, onRefreshRequest)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibilityChange)

      if (retryTimer) {
        clearTimeout(retryTimer)
      }

      stopUpdateChecks?.()
    }
  }, [locale, t])

  return null
}
