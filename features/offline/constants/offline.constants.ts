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

/** Stores whose home page `PRECACHE_DOCS` saves (`operations` for an owner, the bare home for an employee). */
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
 * without the locale prefix: the dashboard, `operations` (owner), the POS and the bare store home (employee).
 */
export const ALLOWED_DOCUMENT_PATTERNS: readonly RegExp[] = [
  /^\/dashboard$/,
  /^\/stores\/[^/]+\/operations$/,
  /^\/new-sale$/,
  // Home of an employee. The owner is redirected from here to `operations` (a redirect is never saved).
  /^\/stores\/[^/]+$/,
]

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

/** Name of the IndexedDB that holds the saved data (the queue of sales lives apart, in `lanzate_pos`). */
export const OFFLINE_DB_NAME = 'lanzate_offline'

/** Version of the shape of `lanzate_offline` (object stores). A change of a record's shape uses `schema` instead. */
export const OFFLINE_DB_VERSION = 1

/** A new preload is not started before this long after the last one (unless the owner, stores or locale changed). */
export const PRELOAD_MIN_INTERVAL_MS = 6 * 60 * 60 * 1000

/** Products per page of the offline catalog (`getPosOfflineCatalogAction`). */
export const CATALOG_PAGE_SIZE = 300

/** The catalog kept in memory for the search is dropped after this long (a safety net for another tab saving it). */
export const CATALOG_MEMORY_TTL_MS = 10 * 60 * 1000

/** Branches whose payment methods the preload saves, per store. */
export const OFFLINE_MAX_PRELOAD_BRANCHES = 10

/** `isOfflineClosing()` expires after this long, in case the tab that was closing the session died. */
export const OFFLINE_CLOSING_TIMEOUT_MS = 10_000

/** `getSession` waits at most this long to know who the person is (an expired token with no way out hangs). */
export const OWNER_SESSION_TIMEOUT_MS = 3_000

/** Name of the Web Lock that keeps two tabs from running the preload at once. */
export const OFFLINE_PRELOAD_LOCK_NAME = 'lanzate-offline-preload'

/** `BroadcastChannel` that tells the other tabs a sign-out is clearing the device (`closing`, `closing-done`). */
export const OFFLINE_LIFECYCLE_CHANNEL = 'lanzate-offline-lifecycle'

/**
 * `deleteDatabase` waits this long for the request to finish while another connection holds the database
 * (`blocked`). It is one request: it is never repeated, because a blocked one stays queued and still completes.
 */
export const DELETE_DATABASE_TIMEOUT_MS = 5_000

/** `indexedDB.open` that does not answer within this long is given up (it must not hold the preload's Web Lock). */
export const OFFLINE_OPEN_TIMEOUT_MS = 8_000

/** One server action of the preload that does not answer within this long counts as "no response" (network). */
export const PRELOAD_ACTION_TIMEOUT_MS = 30_000

/** The bootstrap tries the preload again this long after it was cut by a sign-out, up to `PRELOAD_MAX_RETRIES` times. */
export const PRELOAD_RETRY_DELAY_MS = 15_000
export const PRELOAD_MAX_RETRIES = 3

/** Maximum wait for a logout server action before falling back to the local logout path. */
export const LOGOUT_REQUEST_TIMEOUT_MS = 5_000

/** Maximum wait for the access revalidation request: Wi-Fi with no way out never answers, and it must not block later runs. */
export const REVALIDATE_REQUEST_TIMEOUT_MS = 15_000

/** Maximum wait to count the queue at sign-out: a blocked IndexedDB never answers, and the person must still be able to leave. */
export const QUEUE_COUNT_TIMEOUT_MS = 3_000

/** Prefix of the `localStorage` keys of the POS that belong to the person and are cleared at sign-out. */
export const POS_LOCAL_STORAGE_PREFIX = 'pos:'

/** Which queued items the sync uploads: only those of the selected store, or everything of the signed-in user. */
export type OfflineStoreScope = 'selected' | 'any'

/**
 * Scope of the upload when nobody is inside the POS (no store selected): everything of the signed-in user, from any
 * screen (decision D1, spec 4.9 and 10.10). The server validates access on every upload.
 */
export const OUTSIDE_POS_STORE_SCOPE: OfflineStoreScope = 'any'

/** Route that answers 204 without touching the database: the connectivity check pings it (spec 4.10). */
export const HEALTH_CHECK_PATH = '/api/health'

/**
 * Maximum wait for the connectivity ping. Generous on purpose: `unreachable` disables the write buttons and sends the
 * payment to the queue, so a slow network (or the dev server compiling the route) must not look like "no connection".
 */
export const HEALTH_CHECK_TIMEOUT_MS = 8_000

/** Ping period while the state is not `online` or something waits in the queue. */
export const HEALTH_CHECK_INTERVAL_MS = 20_000

/** How long the indicator stays green ("Se subieron N") after something went up. */
export const SYNCED_INDICATOR_MS = 6_000

/** Most recently uploaded items kept for the panel, and how long they stay. */
export const RECENT_SYNCED_MAX = 20
export const RECENT_SYNCED_MAX_AGE_MS = 24 * 60 * 60 * 1000

/** The status panel asks `OfflineBootstrap` to run the preload now (ignoring the 6 h rule); it answers with the done event. */
export const OFFLINE_REFRESH_REQUEST_EVENT = 'lanzate:offline-refresh-request'
export const OFFLINE_REFRESH_DONE_EVENT = 'lanzate:offline-refresh-done'
