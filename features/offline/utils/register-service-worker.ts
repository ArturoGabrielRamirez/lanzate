import {
  DOCS_CACHE,
  IMAGES_CACHE,
  META_CACHE,
  OFFLINE_SCREEN_CACHE_PREFIX,
  STATIC_CACHE_PREFIX,
  SW_UPDATE_CHECK_INTERVAL_MS,
} from '@/features/offline/constants/offline.constants'

/** Whether it is time to ask the browser for a new `sw.js`: only online, first time or after the interval. */
export function shouldCheckForServiceWorkerUpdate(
  now: number,
  lastCheck: number | null,
  online: boolean,
  intervalMs: number = SW_UPDATE_CHECK_INTERVAL_MS
): boolean {
  if (!online) {
    return false
  }

  return lastCheck === null || now - lastCheck >= intervalMs
}

export function isServiceWorkerSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator
}

/**
 * Development: remove any service worker of this origin and the `lanzate-*` caches, so a previous `bun start`
 * does not leave `bun dev` on `localhost:3000` serving old files.
 */
export async function unregisterServiceWorkerAndCaches(): Promise<void> {
  try {
    if (isServiceWorkerSupported()) {
      const registrations = await navigator.serviceWorker.getRegistrations()

      await Promise.all(registrations.map((registration) => registration.unregister()))
    }

    if (typeof caches !== 'undefined') {
      const names = await caches.keys()
      const ours = names.filter(
        (name) =>
          name.startsWith(STATIC_CACHE_PREFIX) ||
          name.startsWith(OFFLINE_SCREEN_CACHE_PREFIX) ||
          [DOCS_CACHE, IMAGES_CACHE, META_CACHE].includes(name)
      )

      await Promise.all(ours.map((name) => caches.delete(name)))
    }
  } catch (error) {
    console.warn('[offline] could not remove the service worker', error)
  }
}

/**
 * Production: registers `/sw.js` and asks for a new version every hour and when the tab gets focus back after
 * more than an hour (a POS left open all day almost never navigates, which is when the browser would look).
 * Returns a cleanup function, or `null` when the browser has no service workers.
 */
export async function registerServiceWorker(): Promise<(() => void) | null> {
  if (!isServiceWorkerSupported()) {
    return null
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
    let lastCheck: number | null = Date.now()

    const check = () => {
      if (!shouldCheckForServiceWorkerUpdate(Date.now(), lastCheck, navigator.onLine)) {
        return
      }

      lastCheck = Date.now()
      registration.update().catch(() => {})
    }

    const interval = window.setInterval(check, SW_UPDATE_CHECK_INTERVAL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        check()
      }
    }

    document.addEventListener('visibilitychange', onVisible)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  } catch (error) {
    console.warn('[offline] service worker registration failed', error)

    return null
  }
}
