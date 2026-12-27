/**
 * In-memory `CacheStorage` for the service worker tests. Just what `sw-handlers.ts` uses:
 * `open`, `has`, `delete`, `keys` on the storage; `match`, `put`, `keys`, `delete` on a cache.
 *
 * - `keys()` keep creation order (the worker prunes "the oldest first" on that).
 * - `match` honors `ignoreSearch` and, simplified, a `Vary` header (a stored answer with `Vary` only matches
 *   with `ignoreVary: true`), and records the options it was called with in `matchCalls`.
 * - `failPut(cacheName)` makes every `put` into that cache reject (full disk).
 */

interface StoredEntry {
  url: string
  status: number
  statusText: string
  headers: Headers
  body: ArrayBuffer
}

export interface MatchCall {
  cacheName: string
  url: string
  options: { ignoreSearch?: boolean; ignoreVary?: boolean } | undefined
}

function urlOf(input: Request | string): string {
  return typeof input === 'string' ? input : input.url
}

function withoutSearch(url: string): string {
  const parsed = new URL(url)

  return `${parsed.origin}${parsed.pathname}`
}

export interface FakeCacheStorage {
  storage: CacheStorage
  matchCalls: MatchCall[]
  /** Names of the existing caches, in creation order. */
  names(): string[]
  /** URLs stored in a cache (empty when it does not exist). */
  urls(cacheName: string): string[]
  /** Text of a stored entry, or `undefined`. */
  textOf(cacheName: string, url: string): Promise<string | undefined>
  /** Headers of a stored entry, or `undefined`. */
  headersOf(cacheName: string, url: string): Headers | undefined
  /** Puts an entry straight in a cache (test setup). */
  seed(cacheName: string, url: string, body: string, headers?: Record<string, string>): Promise<void>
  failPut(cacheName: string): void
}

export function createFakeCacheStorage(): FakeCacheStorage {
  const stores = new Map<string, Map<string, StoredEntry>>()
  const failing = new Set<string>()
  const matchCalls: MatchCall[] = []

  function makeCache(name: string, entries: Map<string, StoredEntry>): Cache {
    const toResponse = (entry: StoredEntry) =>
      new Response(entry.body.slice(0), {
        status: entry.status,
        statusText: entry.statusText,
        headers: new Headers(entry.headers),
      })

    const cache = {
      async match(input: Request | string, options?: { ignoreSearch?: boolean; ignoreVary?: boolean }) {
        const url = urlOf(input)

        matchCalls.push({ cacheName: name, url, options })

        for (const entry of entries.values()) {
          const same = options?.ignoreSearch ? withoutSearch(entry.url) === withoutSearch(url) : entry.url === url

          if (!same) {
            continue
          }

          if (entry.headers.has('vary') && !options?.ignoreVary) {
            continue
          }

          return toResponse(entry)
        }

        return undefined
      },
      async put(input: Request | string, response: Response) {
        if (failing.has(name)) {
          throw new DOMException('QuotaExceededError', 'QuotaExceededError')
        }

        const url = urlOf(input)

        entries.set(url, {
          url,
          status: response.status,
          statusText: response.statusText,
          headers: new Headers(response.headers),
          body: await response.arrayBuffer(),
        })
      },
      async delete(input: Request | string) {
        return entries.delete(urlOf(input))
      },
      async keys() {
        return [...entries.keys()].map((url) => new Request(url))
      },
    }

    return cache as unknown as Cache
  }

  const storage = {
    async open(name: string) {
      let entries = stores.get(name)

      if (!entries) {
        entries = new Map()
        stores.set(name, entries)
      }

      return makeCache(name, entries)
    },
    async has(name: string) {
      return stores.has(name)
    },
    async delete(name: string) {
      return stores.delete(name)
    },
    async keys() {
      return [...stores.keys()]
    },
  } as unknown as CacheStorage

  return {
    storage,
    matchCalls,
    names: () => [...stores.keys()],
    urls: (cacheName) => [...(stores.get(cacheName)?.keys() ?? [])],
    async textOf(cacheName, url) {
      const entry = stores.get(cacheName)?.get(url)

      return entry ? new TextDecoder().decode(entry.body) : undefined
    },
    headersOf: (cacheName, url) => stores.get(cacheName)?.get(url)?.headers,
    async seed(cacheName, url, body, headers) {
      const cache = await storage.open(cacheName)

      await cache.put(url, new Response(body, { headers }))
    },
    failPut: (cacheName) => {
      failing.add(cacheName)
    },
  }
}
