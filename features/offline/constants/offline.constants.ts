/**
 * Offline constants shared by the service worker, its build script and the client bootstrap.
 * Pure values only: this file is bundled into `public/sw.js`, so it must not import anything heavy.
 */

/** Cache holding the static files of one build: `lanzate-static-<BUILD_ID>`. */
export const STATIC_CACHE_PREFIX = 'lanzate-static-'

/** Cache holding the HTML of the allowed pages (one entry per route). */
export const DOCS_CACHE = 'lanzate-docs-v1'

/**
 * Cache holding the "no connection" screens (`/es/offline`, `/en/offline`) of one build: `lanzate-offline-<BUILD_ID>`.
 * Static, no user data: `CLEAR_DOCS` and an owner change never touch it; `activate` deletes the other builds'.
 */
export const OFFLINE_SCREEN_CACHE_PREFIX = 'lanzate-offline-'

/** Cache holding images (`/_next/image*`, `/brand/*`, `/pwa/*`), stale-while-revalidate. */
export const IMAGES_CACHE = 'lanzate-images-v1'

/** Cache holding `meta/owner` and one `meta/serve/<clientId>` entry per client. Never a map that is rewritten. */
export const META_CACHE = 'lanzate-meta-v1'

/** Key (a path under the worker origin) of the entry that says who owns `docs`. */
export const META_OWNER_PATH = '/meta/owner'

/** Prefix of the per-client "this navigation came from the saved copy" entries. */
export const META_SERVE_PREFIX = '/meta/serve/'

/** Response header with the device time at which a page was saved (`GET_SERVE_INFO`). */
export const SAVED_AT_HEADER = 'x-lanzate-saved-at'

/** How long a navigation waits for the network before it falls back to the saved page. */
export const NETWORK_TIMEOUT_MS = 6000

/** How long a private page (never saved) waits for the network before the "no connection" screen answers. */
export const PRIVATE_NETWORK_TIMEOUT_MS = 10000

/** `meta/serve/*` entries kept at most; the oldest are pruned past this. */
export const MAX_SERVE_ENTRIES = 10

/** Entries kept in the images cache; the oldest is deleted past this. */
export const MAX_IMAGE_ENTRIES = 150

/** Static files of the build that are precached at install time, this many at a time. */
export const PRECACHE_CONCURRENCY = 6

/** Files bigger than this are left out of the precache (they are fetched on demand). */
export const PRECACHE_MAX_FILE_BYTES = 1_500_000

/** File extensions of `.next/static` that are precached. */
export const PRECACHE_EXTENSIONS = ['.js', '.css', '.woff2', '.png', '.svg'] as const

/** Stores (owned ones) whose home page `PRECACHE_DOCS` saves. */
export const OFFLINE_MAX_PRELOAD_STORES = 5

/** Looks for a new service worker at most this often (a POS left open all day rarely navigates). */
export const SW_UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

/** Supported locales (same as `i18n/routing.ts`; duplicated because the worker bundle cannot import next-intl). */
export const OFFLINE_LOCALES = ['es', 'en'] as const

export type OfflineLocale = (typeof OFFLINE_LOCALES)[number]

export const OFFLINE_DEFAULT_LOCALE: OfflineLocale = 'es'

/** Path (without locale) of the "no connection" screen. */
export const OFFLINE_PAGE_PATH = '/offline'

/**
 * Pages whose HTML is saved and served when there is no network (network-first). Matched against the path
 * without the locale prefix. Stage 4 adds `/new-sale`.
 */
export const ALLOWED_DOCUMENT_PATTERNS: readonly RegExp[] = [/^\/dashboard$/, /^\/stores\/[^/]+\/operations$/]

/** Private areas that are never saved: network only, `/<locale>/offline` when the network fails. */
export const PRIVATE_DOCUMENT_PATTERNS: readonly RegExp[] = [
  /^\/stores(\/|$)/,
  /^\/profile(\/|$)/,
  /^\/notifications$/,
  /^\/reply$/,
  /^\/legal(\/|$)/,
]

/** Where the browser opens the app (the manifest `start_url`). */
export const OFFLINE_START_PATH = '/dashboard'
