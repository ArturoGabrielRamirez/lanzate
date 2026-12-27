import {
  createServiceWorkerHandlers,
  type ExtendableEventLike,
  type FetchEventLike,
  type MessageEventLike,
} from '@/features/offline/sw/sw-handlers'

/**
 * Entry point of `public/sw.js` (bundled by `scripts/build-service-worker.ts`). It only wires the events to the
 * handlers; the logic lives in `sw-handlers.ts`. `__BUILD_ID__` and `__PRECACHE_MANIFEST__` are replaced at build time.
 */

declare const __BUILD_ID__: string
declare const __PRECACHE_MANIFEST__: string[]

interface ServiceWorkerScopeLike {
  location: { origin: string }
  clients: { claim(): Promise<void> }
  skipWaiting(): Promise<void>
  addEventListener(type: string, listener: (event: Event) => void): void
}

declare const self: ServiceWorkerScopeLike

const handlers = createServiceWorkerHandlers({
  caches,
  fetch: (input, init) => fetch(input, init),
  now: () => Date.now(),
  clients: self.clients,
  skipWaiting: () => self.skipWaiting(),
  buildId: __BUILD_ID__,
  precacheManifest: __PRECACHE_MANIFEST__,
  origin: self.location.origin,
})

self.addEventListener('install', (event) => handlers.handleInstall(event as unknown as ExtendableEventLike))
self.addEventListener('activate', (event) => handlers.handleActivate(event as unknown as ExtendableEventLike))
self.addEventListener('fetch', (event) => handlers.handleFetch(event as unknown as FetchEventLike))
self.addEventListener('message', (event) => handlers.handleMessage(event as unknown as MessageEventLike))
