import {
  DOCS_CACHE,
  IMAGES_CACHE,
  MAX_IMAGE_ENTRIES,
  MAX_SERVE_ENTRIES,
  META_CACHE,
  META_OWNER_PATH,
  META_SERVE_PREFIX,
  NETWORK_TIMEOUT_MS,
  OFFLINE_DEFAULT_LOCALE,
  OFFLINE_LOCALES,
  OFFLINE_PAGE_PATH,
  OFFLINE_SCREEN_CACHE_PREFIX,
  PRECACHE_CONCURRENCY,
  PRIVATE_NETWORK_TIMEOUT_MS,
  SAVED_AT_HEADER,
  STATIC_CACHE_PREFIX,
  type OfflineLocale,
} from '@/features/offline/constants/offline.constants'
import type {
  DeleteDocsResponse,
  GetServeInfoResponse,
  GetStatusResponse,
  PrecacheDocsResponse,
  ServiceWorkerMessage,
  SetOwnerResponse,
} from '@/features/offline/types/service-worker.types'
import {
  classifyRequest,
  documentCacheKey,
  isAllowedDocumentPath,
  isCacheableDocumentResponse,
  isOfflinePagePath,
  pickCachedDocument,
  splitLocalePath,
  storeHomeToOperationsPath,
} from '@/features/offline/utils/sw-routing'

/**
 * Service worker logic with every dependency injected (`caches`, `fetch`, clock, `clients`, timers), so the tests
 * run it with fakes. Local minimal event types: the `webworker` lib is not part of the tsconfig.
 */

export interface ExtendableEventLike {
  waitUntil(promise: Promise<unknown>): void
}

export interface FetchEventLike extends ExtendableEventLike {
  request: Request
  /** Id of the client the navigation will create (not available in every browser). */
  resultingClientId?: string
  respondWith(response: Promise<Response> | Response): void
}

export interface MessageEventLike extends ExtendableEventLike {
  data: unknown
  ports: ReadonlyArray<{ postMessage(message: unknown): void }>
  /** The client that sent the message (`id` is the client id). */
  source: { id?: string } | null
}

export interface ServiceWorkerDeps {
  caches: CacheStorage
  fetch: (input: Request | string, init?: RequestInit) => Promise<Response>
  now: () => number
  clients: { claim(): Promise<void> }
  skipWaiting: () => Promise<void>
  buildId: string
  /** Paths (`/_next/static/...`, already encoded) saved at install time. */
  precacheManifest: readonly string[]
  /** Origin the worker serves (`self.location.origin`). */
  origin: string
  setTimeout?: (callback: () => void, ms: number) => unknown
  clearTimeout?: (handle: unknown) => void
  warn?: (...args: unknown[]) => void
}

/** `true` while the generation captured at the start of an operation is still the current one. */
export function isGenerationCurrent(captured: number, current: number): boolean {
  return captured === current
}

function isOfflineLocale(value: unknown): value is OfflineLocale {
  return typeof value === 'string' && (OFFLINE_LOCALES as readonly string[]).includes(value)
}

function isMessage(data: unknown): data is ServiceWorkerMessage {
  return typeof data === 'object' && data !== null && typeof (data as { type?: unknown }).type === 'string'
}

export function createServiceWorkerHandlers(deps: ServiceWorkerDeps) {
  const { caches, origin } = deps
  const schedule = deps.setTimeout ?? ((callback: () => void, ms: number) => setTimeout(callback, ms))
  const cancel = deps.clearTimeout ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>))
  const warn = deps.warn ?? ((...args: unknown[]) => console.warn(...args))
  const currentStaticCache = `${STATIC_CACHE_PREFIX}${deps.buildId}`
  const currentScreenCache = `${OFFLINE_SCREEN_CACHE_PREFIX}${deps.buildId}`

  /** Bumped by `CLEAR_DOCS`, `DELETE_DOCS` and by `SET_OWNER` with another owner; an operation that started earlier must not save. */
  let docsGeneration = 0

  // ---- helpers -----------------------------------------------------------------------------------------------

  function metaKey(path: string): string {
    return `${origin}${path}`
  }

  async function readOwner(): Promise<{ ownerId: string; locale: OfflineLocale } | null> {
    try {
      const cache = await caches.open(META_CACHE)
      const hit = await cache.match(metaKey(META_OWNER_PATH))

      if (!hit) {
        return null
      }

      const value = (await hit.json()) as { ownerId?: unknown; locale?: unknown }

      if (typeof value.ownerId !== 'string' || !isOfflineLocale(value.locale)) {
        return null
      }

      return { ownerId: value.ownerId, locale: value.locale }
    } catch {
      return null
    }
  }

  async function writeOwner(ownerId: string, locale: OfflineLocale): Promise<void> {
    const cache = await caches.open(META_CACHE)

    await cache.put(metaKey(META_OWNER_PATH), new Response(JSON.stringify({ ownerId, locale })))
  }

  /**
   * Saves a page. Re-checks the generation after every `await` and right before the `put`: a response that comes
   * back after `CLEAR_DOCS` must not recreate `lanzate-docs-v1` with the HTML of the user who left.
   */
  async function storeDocument(key: string, response: Response, generation: number): Promise<boolean> {
    if (!isGenerationCurrent(generation, docsGeneration)) {
      return false
    }

    const body = await response.arrayBuffer()

    if (!isGenerationCurrent(generation, docsGeneration)) {
      return false
    }

    const cache = await caches.open(DOCS_CACHE)

    if (!isGenerationCurrent(generation, docsGeneration)) {
      return false
    }

    // The body is already decoded: keeping these headers would describe bytes that are no longer there.
    const headers = new Headers(response.headers)
    headers.delete('content-encoding')
    headers.delete('content-length')
    headers.set(SAVED_AT_HEADER, new Date(deps.now()).toISOString())

    await cache.put(
      key,
      new Response(body, { status: response.status, statusText: response.statusText, headers })
    )

    // A store has two homes (`operations` for the owner, the bare home for an employee): the one that was not just
    // saved is an old copy from when the person had the other role, and must never win over this one
    await Promise.all(siblingStoreHomeKeys(key).map((sibling) => cache.delete(sibling)))

    return true
  }

  /** The other home of the same store (same origin, any locale): the old copy a role change leaves behind. */
  function siblingStoreHomeKeys(key: string): string[] {
    const { pathname } = new URL(key)
    const { path } = splitLocalePath(pathname)
    const operations = /^\/stores\/([^/]+)\/operations$/.exec(path)
    const home = /^\/stores\/([^/]+)$/.exec(path)
    const sub = operations?.[1] ?? home?.[1]

    if (!sub) {
      return []
    }

    const siblingPath = operations ? `/stores/${sub}` : `/stores/${sub}/operations`

    return OFFLINE_LOCALES.map((locale) => `${origin}/${locale}${siblingPath}`)
  }

  function screenKey(locale: OfflineLocale): string {
    return `${origin}/${locale}${OFFLINE_PAGE_PATH}`
  }

  /**
   * Saves a "no connection" screen in its own cache (per build). Static page with no user data, so it does not
   * depend on the generation: `CLEAR_DOCS` and an owner change leave it alone.
   */
  async function storeOfflineScreen(key: string, response: Response): Promise<void> {
    const body = await response.arrayBuffer()
    const headers = new Headers(response.headers)

    headers.delete('content-encoding')
    headers.delete('content-length')

    const cache = await caches.open(currentScreenCache)

    await cache.put(key, new Response(body, { status: response.status, statusText: response.statusText, headers }))
  }

  async function hasOfflineScreen(key: string): Promise<boolean> {
    if (!(await caches.has(currentScreenCache))) {
      return false
    }

    const cache = await caches.open(currentScreenCache)

    return Boolean(await cache.match(key, { ignoreVary: true }))
  }

  /** The saved screen for a locale, or the one of the other language (better than the browser error). */
  async function readOfflineScreen(path: string): Promise<Response | null> {
    if (!(await caches.has(currentScreenCache))) {
      return null
    }

    const cache = await caches.open(currentScreenCache)
    const wanted = splitLocalePath(path).locale ?? OFFLINE_DEFAULT_LOCALE
    const order = [wanted, ...OFFLINE_LOCALES.filter((locale) => locale !== wanted)]

    for (const locale of order) {
      const hit = await cache.match(screenKey(locale), { ignoreVary: true })

      if (hit) {
        return hit
      }
    }

    return null
  }

  async function pruneServeEntries(keepKey: string): Promise<void> {
    const cache = await caches.open(META_CACHE)
    const keys = await cache.keys()
    const serveKeys = keys.filter((request) => new URL(request.url).pathname.startsWith(META_SERVE_PREFIX))
    const excess = serveKeys.length - MAX_SERVE_ENTRIES

    if (excess <= 0) {
      return
    }

    // `keys()` returns the oldest first.
    const victims = serveKeys.filter((request) => request.url !== keepKey).slice(0, excess)

    await Promise.all(victims.map((request) => cache.delete(request)))
  }

  /** One entry per client (never a map that is read, changed and written back): concurrent navigations lose nothing. */
  async function writeServeEntry(clientId: string, savedAt: string | null): Promise<void> {
    const key = metaKey(`${META_SERVE_PREFIX}${encodeURIComponent(clientId)}`)
    const cache = await caches.open(META_CACHE)

    await cache.put(key, new Response(JSON.stringify({ savedAt })))
    await pruneServeEntries(key)
  }

  async function listSavedDocuments(): Promise<Array<{ pathname: string; key: string }>> {
    const cache = await caches.open(DOCS_CACHE)
    const keys = await cache.keys()

    return keys.map((request) => ({ pathname: new URL(request.url).pathname, key: request.url }))
  }

  /**
   * Looks for the saved answer to a navigation: the saved copy of the page (see `pickCachedDocument`) or, when
   * `offlineScreen` is true and there is no copy, the saved "no connection" screen. `null` when there is nothing to
   * serve (the caller decides: wait for a slow network, or `Response.error()`). `requestPath` replaces the path of
   * the request (used for the saved `operations` page that stands in for a redirecting store home).
   */
  async function serveSavedDocument(
    event: FetchEventLike,
    options: { offlineScreen: boolean; requestPath?: string }
  ): Promise<Response | null> {
    try {
      const requestPath = options.requestPath ?? new URL(event.request.url).pathname
      const saved = await listSavedDocuments()
      const owner = await readOwner()
      const chosen = pickCachedDocument({
        requestPath,
        cachedPaths: saved.map((item) => item.pathname),
        ownerLocale: owner?.locale ?? null,
      })

      if (isOfflinePagePath(chosen)) {
        return options.offlineScreen ? await readOfflineScreen(chosen) : null
      }

      const entry = saved.find((item) => item.pathname === chosen)

      if (!entry) {
        return null
      }

      const cache = await caches.open(DOCS_CACHE)
      const hit = await cache.match(entry.key, { ignoreVary: true })

      if (!hit) {
        return null
      }

      // The "no connection" screen never gets here (it has its own cache): this is always a copy of a real page.
      if (event.resultingClientId) {
        const write = writeServeEntry(event.resultingClientId, hit.headers.get(SAVED_AT_HEADER)).catch((error) => {
          warn('[sw] could not note the served copy', error)
        })

        event.waitUntil(write)
        // Done before the navigation is answered, so the page never asks before the note exists.
        await write
      }

      return hit
    } catch (error) {
      warn('[sw] could not read the saved page', error)

      return null
    }
  }

  /**
   * The saved copy of the requested page. The bare home of a store has a copy only for an employee (the owner is
   * redirected from there to `operations`, and a redirect is never saved): with no copy of its own, the saved
   * `operations` page of that store answers, as long as an owner is recorded (the saved pages belong to one person).
   */
  async function serveSavedCopy(event: FetchEventLike): Promise<Response | null> {
    const copy = await serveSavedDocument(event, { offlineScreen: false })

    if (copy) {
      return copy
    }

    const operationsPath = storeHomeToOperationsPath(new URL(event.request.url).pathname)

    if (operationsPath && (await readOwner())) {
      return serveSavedDocument(event, { offlineScreen: false, requestPath: operationsPath })
    }

    return null
  }

  // ---- fetch -------------------------------------------------------------------------------------------------

  type Raced = { kind: 'response'; response: Response } | { kind: 'failed' } | { kind: 'timeout' }

  async function handleAllowedDocument(event: FetchEventLike): Promise<Response> {
    const generation = docsGeneration
    const key = documentCacheKey(event.request.url)

    // `fetch(event.request)`: navigations use `redirect: 'manual'`, and a `Response` with `redirected === true`
    // (what `fetch(url)` gives) cannot go to `respondWith`.
    const network = deps.fetch(event.request)
    let timer: unknown = null
    const timeout = new Promise<Raced>((resolve) => {
      timer = schedule(() => resolve({ kind: 'timeout' }), NETWORK_TIMEOUT_MS)
    })
    const outcome = await Promise.race([
      network.then(
        (response): Raced => ({ kind: 'response', response }),
        (): Raced => ({ kind: 'failed' })
      ),
      timeout,
    ])

    cancel(timer)

    if (outcome.kind === 'response') {
      const { response } = outcome

      // An `opaqueredirect` (expired session, bare `/dashboard`) goes out as it is and is never saved.
      if (isCacheableDocumentResponse(response) && isGenerationCurrent(generation, docsGeneration)) {
        const save = storeDocument(key, response.clone(), generation).catch((error) => {
          warn('[sw] could not save the page', error)
        })

        event.waitUntil(save)
      }

      return response
    }

    if (outcome.kind === 'timeout') {
      // The request keeps going: if it answers later, it refreshes the saved page.
      event.waitUntil(
        network
          .then(async (late) => {
            if (isCacheableDocumentResponse(late)) {
              await storeDocument(key, late.clone(), generation)
            }
          })
          .catch(() => {})
      )
    }

    // The timer won: prefer the saved copy, but with no copy the slow request may still answer well, so wait for it
    // instead of showing the "no connection" screen (which is the last resort if that request fails too).
    if (outcome.kind === 'timeout') {
      const copy = await serveSavedCopy(event)

      if (copy) {
        return copy
      }

      return network.catch(async (error: unknown) => {
        const screen = await serveSavedDocument(event, { offlineScreen: true })

        // Nothing saved at all: the navigation fails as it did before there was a screen.
        if (!screen) {
          throw error
        }

        return screen
      })
    }

    // The network failed: the saved copy, or the "no connection" screen, or the browser error.
    return (
      (await serveSavedCopy(event)) ?? (await serveSavedDocument(event, { offlineScreen: true })) ?? Response.error()
    )
  }

  async function handlePrivateDocument(event: FetchEventLike): Promise<Response> {
    const network = deps.fetch(event.request)
    let timer: unknown = null
    const timeout = new Promise<Raced>((resolve) => {
      timer = schedule(() => resolve({ kind: 'timeout' }), PRIVATE_NETWORK_TIMEOUT_MS)
    })
    const outcome = await Promise.race([
      network.then(
        (response): Raced => ({ kind: 'response', response }),
        (): Raced => ({ kind: 'failed' })
      ),
      timeout,
    ])

    cancel(timer)

    if (outcome.kind === 'response') {
      return outcome.response
    }

    if (outcome.kind === 'failed') {
      warn('[sw] private page without network')
    }

    // Failed or too slow (lie-fi): the saved copy or the screen. With nothing saved, a slow request is still awaited.
    const fallback = await serveSavedDocument(event, { offlineScreen: true })

    if (fallback) {
      return fallback
    }

    return outcome.kind === 'timeout' ? network : Response.error()
  }

  async function findStaticMatch(request: Request): Promise<Response | undefined> {
    const names = await caches.keys()
    const staticNames = names.filter((name) => name.startsWith(STATIC_CACHE_PREFIX))
    // The current build first, then the others (an HTML saved before a deploy still needs its old files).
    const ordered = [currentStaticCache, ...staticNames.filter((name) => name !== currentStaticCache).reverse()]

    for (const name of ordered) {
      if (!staticNames.includes(name)) {
        continue
      }

      const cache = await caches.open(name)
      // `?dpl=<id>` (Vercel) and any other query: the files are immutable and hashed.
      const hit = await cache.match(request.url, { ignoreSearch: true, ignoreVary: true })

      if (hit) {
        return hit
      }
    }

    return undefined
  }

  async function handleStatic(event: FetchEventLike): Promise<Response> {
    const { request } = event
    const hit = await findStaticMatch(request)

    if (hit) {
      return hit
    }

    const response = await deps.fetch(request)

    if (response.status === 200) {
      const url = new URL(request.url)
      const copy = response.clone()
      // A full or failing disk must not turn a file that arrived into a network error.
      const save = caches
        .open(currentStaticCache)
        .then((cache) => cache.put(`${url.origin}${url.pathname}`, copy))
        .catch((error) => {
          warn('[sw] could not save the static file', error)
        })

      event.waitUntil(save)
    }

    return response
  }

  async function trimImages(cache: Cache): Promise<void> {
    const keys = await cache.keys()
    const excess = keys.length - MAX_IMAGE_ENTRIES

    if (excess > 0) {
      await Promise.all(keys.slice(0, excess).map((request) => cache.delete(request)))
    }
  }

  async function refreshImage(event: FetchEventLike): Promise<Response> {
    const { request } = event
    const response = await deps.fetch(request)

    if (response.status === 200) {
      const copy = response.clone()
      // Same as static files: a failed save never rejects the answer.
      const save = caches
        .open(IMAGES_CACHE)
        .then(async (cache) => {
          await cache.put(request.url, copy)
          await trimImages(cache)
        })
        .catch((error) => {
          warn('[sw] could not save the image', error)
        })

      event.waitUntil(save)
    }

    return response
  }

  async function handleImage(event: FetchEventLike): Promise<Response> {
    const cache = await caches.open(IMAGES_CACHE)
    const hit = await cache.match(event.request.url, { ignoreVary: true })

    if (hit) {
      event.waitUntil(refreshImage(event).catch(() => {}))

      return hit
    }

    return refreshImage(event)
  }

  function handleFetch(event: FetchEventLike): void {
    const { request } = event
    const kind = classifyRequest({
      method: request.method,
      mode: request.mode,
      url: request.url,
      origin,
      isRsc: request.headers.has('RSC'),
    })

    switch (kind) {
      case 'document-allowed':
        event.respondWith(handleAllowedDocument(event))

        return
      case 'document-private':
        event.respondWith(handlePrivateDocument(event))

        return
      case 'static':
        event.respondWith(handleStatic(event))

        return
      case 'image':
        event.respondWith(handleImage(event))

        return
      default:
        // Not ours: no `respondWith`, the browser goes to the network as usual.
    }
  }

  // ---- messages ----------------------------------------------------------------------------------------------

  /** Leaves `lanzate-offline-<build>` (the static "no connection" screens) alone. */
  async function clearDocs(): Promise<void> {
    docsGeneration += 1
    await Promise.all([caches.delete(DOCS_CACHE), caches.delete(META_CACHE)])
  }

  /**
   * Forgets the saved copies of some pages (the homes of a store the person lost). Same rules as `precacheDocs`
   * (own origin, an allowed page); anything else is ignored. The generation goes up so a download of one of these
   * pages that is still in flight cannot save it again. The "served copy" notes of the deleted copies go too: they
   * only keep the `savedAt` of the copy, so the ones that match a deleted copy's moment are the ones that point at it
   * (`savedAt` is in milliseconds and not unique: another page saved at the same millisecond loses its note too,
   * which only hides the "served copy" notice of that tab, never data).
   */
  async function deleteDocs(urls: readonly string[]): Promise<DeleteDocsResponse> {
    const keys = new Set<string>()

    for (const url of urls) {
      try {
        const parsed = new URL(url, origin)

        if (parsed.origin === origin && isAllowedDocumentPath(parsed.pathname) && !isOfflinePagePath(parsed.pathname)) {
          keys.add(documentCacheKey(parsed.href))
        }
      } catch {
        // Not a URL: nothing to forget.
      }
    }

    // Only with something to forget: a call with no valid URL must not cut a download of another tab.
    if (keys.size === 0) {
      return { deleted: 0 }
    }

    docsGeneration += 1

    if (!(await caches.has(DOCS_CACHE))) {
      return { deleted: 0 }
    }

    const docs = await caches.open(DOCS_CACHE)
    const savedAtOfDeleted = new Set<string>()
    let deleted = 0

    for (const key of keys) {
      const hit = await docs.match(key, { ignoreVary: true })

      if (!hit) {
        continue
      }

      const savedAt = hit.headers.get(SAVED_AT_HEADER)

      if (await docs.delete(key, { ignoreVary: true })) {
        deleted += 1

        if (savedAt) {
          savedAtOfDeleted.add(savedAt)
        }
      }
    }

    if (savedAtOfDeleted.size > 0 && (await caches.has(META_CACHE))) {
      const meta = await caches.open(META_CACHE)

      for (const request of await meta.keys()) {
        if (!new URL(request.url).pathname.startsWith(META_SERVE_PREFIX)) {
          continue
        }

        const hit = await meta.match(request)
        const value = hit ? ((await hit.json().catch(() => null)) as { savedAt?: unknown } | null) : null

        if (typeof value?.savedAt === 'string' && savedAtOfDeleted.has(value.savedAt)) {
          await meta.delete(request)
        }
      }
    }

    return { deleted }
  }

  async function setOwner(ownerId: string, locale: OfflineLocale): Promise<SetOwnerResponse> {
    const stored = await readOwner()
    const changed = stored?.ownerId !== ownerId

    if (changed) {
      docsGeneration += 1
      await caches.delete(DOCS_CACHE)
    }

    if (changed || stored?.locale !== locale) {
      await writeOwner(ownerId, locale)
    }

    return { changed }
  }

  async function precacheDocs(urls: readonly string[]): Promise<PrecacheDocsResponse> {
    const generation = docsGeneration
    const result: PrecacheDocsResponse = { saved: [], skipped: [] }

    for (let index = 0; index < urls.length; index += 1) {
      const url = urls[index]

      if (!isGenerationCurrent(generation, docsGeneration)) {
        // Cleared while we were working: drop this one and the rest.
        for (const rest of urls.slice(index)) {
          result.skipped.push({ url: rest, reason: 'cleared' })
        }

        return result
      }

      let key: string

      try {
        const parsed = new URL(url, origin)

        if (parsed.origin !== origin || !(isAllowedDocumentPath(parsed.pathname) || isOfflinePagePath(parsed.pathname))) {
          result.skipped.push({ url, reason: 'not-allowed' })
          continue
        }

        key = documentCacheKey(parsed.href)
      } catch {
        result.skipped.push({ url, reason: 'invalid-url' })
        continue
      }

      if (isOfflinePagePath(new URL(key).pathname) && (await hasOfflineScreen(key))) {
        result.saved.push(url)
        continue
      }

      try {
        const response = await deps.fetch(key, {
          redirect: 'manual',
          credentials: 'same-origin',
          headers: { Accept: 'text/html' },
        })

        if (!isGenerationCurrent(generation, docsGeneration)) {
          for (const rest of urls.slice(index)) {
            result.skipped.push({ url: rest, reason: 'cleared' })
          }

          return result
        }

        if (!isCacheableDocumentResponse(response)) {
          result.skipped.push({ url, reason: response.type === 'opaqueredirect' ? 'redirect' : `status-${response.status}` })
          continue
        }

        if (isOfflinePagePath(new URL(key).pathname)) {
          await storeOfflineScreen(key, response)
          result.saved.push(url)
        } else if (await storeDocument(key, response, generation)) {
          result.saved.push(url)
        } else {
          for (const rest of urls.slice(index)) {
            result.skipped.push({ url: rest, reason: 'cleared' })
          }

          return result
        }
      } catch (error) {
        warn('[sw] could not precache a page', url, error)
        result.skipped.push({ url, reason: 'fetch-failed' })
      }
    }

    return result
  }

  async function getStatus(): Promise<GetStatusResponse> {
    let staticCached = 0

    if (await caches.has(currentStaticCache)) {
      const staticCache = await caches.open(currentStaticCache)

      staticCached = (await staticCache.keys()).length
    }

    const docs: GetStatusResponse['docs'] = []

    if (await caches.has(DOCS_CACHE)) {
      const cache = await caches.open(DOCS_CACHE)

      for (const request of await cache.keys()) {
        const hit = await cache.match(request, { ignoreVary: true })

        docs.push({ url: new URL(request.url).pathname, savedAt: hit?.headers.get(SAVED_AT_HEADER) ?? null })
      }
    }

    return { buildId: deps.buildId, staticCached, staticTotal: deps.precacheManifest.length, docs }
  }

  async function getServeInfo(clientId: string | undefined): Promise<GetServeInfoResponse> {
    if (!clientId || !(await caches.has(META_CACHE))) {
      return { fromCache: false, savedAt: null }
    }

    const cache = await caches.open(META_CACHE)
    const hit = await cache.match(metaKey(`${META_SERVE_PREFIX}${encodeURIComponent(clientId)}`))

    if (!hit) {
      return { fromCache: false, savedAt: null }
    }

    try {
      const value = (await hit.json()) as { savedAt?: unknown }

      return { fromCache: true, savedAt: typeof value.savedAt === 'string' ? value.savedAt : null }
    } catch {
      return { fromCache: false, savedAt: null }
    }
  }

  async function answerMessage(message: ServiceWorkerMessage, source: MessageEventLike['source']): Promise<unknown> {
    switch (message.type) {
      case 'SET_OWNER':
        return setOwner(message.ownerId, isOfflineLocale(message.locale) ? message.locale : 'es')
      case 'PRECACHE_DOCS':
        return precacheDocs(Array.isArray(message.urls) ? message.urls : [])
      case 'CLEAR_DOCS':
        await clearDocs()

        return {}
      case 'DELETE_DOCS':
        return deleteDocs(Array.isArray(message.urls) ? message.urls : [])
      case 'GET_STATUS':
        return getStatus()
      case 'GET_SERVE_INFO':
        return getServeInfo(source?.id)
      default:
        return undefined
    }
  }

  function handleMessage(event: MessageEventLike): void {
    if (!isMessage(event.data)) {
      return
    }

    const port = event.ports[0]
    const work = answerMessage(event.data, event.source).then(
      (answer) => {
        port?.postMessage(answer)
      },
      (error: unknown) => {
        warn('[sw] message failed', error)
        port?.postMessage({ error: true })
      }
    )

    event.waitUntil(work)
  }

  // ---- lifecycle ---------------------------------------------------------------------------------------------

  async function precacheStatic(): Promise<void> {
    const cache = await caches.open(currentStaticCache)
    const previousNames = (await caches.keys())
      .filter((name) => name.startsWith(STATIC_CACHE_PREFIX) && name !== currentStaticCache)
      .reverse()
    const previous: Cache[] = []

    for (const name of previousNames) {
      previous.push(await caches.open(name))
    }

    const queue = [...deps.precacheManifest]
    const failed: string[] = []

    async function saveOne(path: string): Promise<void> {
      const key = `${origin}${path}`

      if (await cache.match(key, { ignoreVary: true })) {
        return
      }

      // Unchanged files (same hashed name) are copied from the previous build without going to the network.
      for (const old of previous) {
        const copy = await old.match(key, { ignoreVary: true })

        if (copy) {
          await cache.put(key, copy)

          return
        }
      }

      try {
        const response = await deps.fetch(key)

        if (response.status !== 200) {
          throw new Error(`status ${response.status}`)
        }

        await cache.put(key, response)
      } catch {
        failed.push(path)
      }
    }

    async function worker(): Promise<void> {
      for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
        await saveOne(path)
      }
    }

    await Promise.all(Array.from({ length: PRECACHE_CONCURRENCY }, () => worker()))

    if (failed.length > 0) {
      // A file that fails does not cancel the install: `GET_STATUS` shows how many are missing.
      warn(`[sw] ${failed.length} static files could not be saved`, failed.slice(0, 10))
    }
  }

  /** The "no connection" screens of this build, saved at install so they never depend on a session or an owner. */
  async function precacheOfflineScreens(): Promise<void> {
    for (const locale of OFFLINE_LOCALES) {
      const key = screenKey(locale)

      try {
        const response = await deps.fetch(key, {
          redirect: 'manual',
          credentials: 'same-origin',
          headers: { Accept: 'text/html' },
        })

        if (isCacheableDocumentResponse(response)) {
          await storeOfflineScreen(key, response)
        }
      } catch (error) {
        // `PRECACHE_DOCS` from the bootstrap tries again.
        warn('[sw] could not save the offline screen', locale, error)
      }
    }
  }

  function handleInstall(event: ExtendableEventLike): void {
    event.waitUntil(
      Promise.all([precacheStatic(), precacheOfflineScreens()])
        .catch((error: unknown) => {
          warn('[sw] static precache failed', error)
        })
        // Safe to activate right away: the worker only adds caches, and the previous build's files stay.
        .then(() => deps.skipWaiting())
    )
  }

  async function cleanOldStaticCaches(): Promise<void> {
    const names = (await caches.keys()).filter((name) => name.startsWith(STATIC_CACHE_PREFIX))
    const others = names.filter((name) => name !== currentStaticCache)
    // Keep the most recently created of the others (the previous build); `keys()` is in creation order.
    const keep = others[others.length - 1]
    const victims = others.filter((name) => name !== keep)

    await Promise.all(victims.map((name) => caches.delete(name)))
  }

  /** The screens of other builds go (the current build's HTML points at its own files). */
  async function cleanOldOfflineScreens(): Promise<void> {
    const names = (await caches.keys()).filter(
      (name) => name.startsWith(OFFLINE_SCREEN_CACHE_PREFIX) && name !== currentScreenCache
    )

    await Promise.all(names.map((name) => caches.delete(name)))
  }

  function handleActivate(event: ExtendableEventLike): void {
    event.waitUntil(
      Promise.all([cleanOldStaticCaches(), cleanOldOfflineScreens()])
        .catch((error: unknown) => {
          warn('[sw] could not clean old caches', error)
        })
        .then(() => deps.clients.claim())
    )
  }

  return { handleFetch, handleMessage, handleInstall, handleActivate, getGeneration: () => docsGeneration }
}
