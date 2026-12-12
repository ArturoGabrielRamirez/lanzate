import {
  ALLOWED_DOCUMENT_PATTERNS,
  OFFLINE_DEFAULT_LOCALE,
  OFFLINE_LOCALES,
  OFFLINE_PAGE_PATH,
  PRIVATE_DOCUMENT_PATTERNS,
  type OfflineLocale,
} from '@/features/offline/constants/offline.constants'
import type { RequestKind } from '@/features/offline/types/service-worker.types'

/**
 * Pure decisions of the service worker (which request is what, which cache key a page uses, which saved page
 * answers a navigation, whether a response may be saved). No Cache Storage, no fetch: testable with `bun run test`.
 */

export interface ClassifyRequestInput {
  method: string
  /** `Request.mode` (`'navigate'` for page navigations). */
  mode: string
  /** Absolute URL of the request. */
  url: string
  /** Origin the worker runs on. Requests to other origins are never touched. */
  origin: string
  /** `true` when the request carries the `RSC` header (client-side navigation payloads). */
  isRsc?: boolean
}

export interface SplitPath {
  locale: OfflineLocale | null
  /** Path without the locale prefix, no trailing slash (`/` stays `/`). */
  path: string
}

function isOfflineLocale(value: string): value is OfflineLocale {
  return (OFFLINE_LOCALES as readonly string[]).includes(value)
}

function stripTrailingSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
}

/** Splits `/es/dashboard` into `{ locale: 'es', path: '/dashboard' }`; `/dashboard` has `locale: null`. */
export function splitLocalePath(pathname: string): SplitPath {
  const clean = stripTrailingSlash(pathname)
  const [, first = '', ...rest] = clean.split('/')

  if (isOfflineLocale(first)) {
    return { locale: first, path: rest.length > 0 ? `/${rest.join('/')}` : '/' }
  }

  return { locale: null, path: clean }
}

function matchesAny(patterns: readonly RegExp[], path: string): boolean {
  return patterns.some((pattern) => pattern.test(path))
}

/** `true` when the path (any locale or none) is one of the pages whose HTML is saved. */
export function isAllowedDocumentPath(pathname: string): boolean {
  return matchesAny(ALLOWED_DOCUMENT_PATTERNS, splitLocalePath(pathname).path)
}

/** `true` when the path is the "no connection" screen. */
export function isOfflinePagePath(pathname: string): boolean {
  return splitLocalePath(pathname).path === OFFLINE_PAGE_PATH
}

/** Decides how the worker treats a request. `ignore` means the worker does not even call `respondWith`. */
export function classifyRequest(input: ClassifyRequestInput): RequestKind {
  if (input.method.toUpperCase() !== 'GET') {
    return 'ignore'
  }

  let url: URL

  try {
    url = new URL(input.url)
  } catch {
    return 'ignore'
  }

  if (url.origin !== input.origin) {
    return 'ignore'
  }

  if (input.isRsc || url.searchParams.has('_rsc')) {
    return 'ignore'
  }

  const { pathname } = url

  if (input.mode === 'navigate') {
    const { path } = splitLocalePath(pathname)

    if (matchesAny(ALLOWED_DOCUMENT_PATTERNS, path)) {
      return 'document-allowed'
    }

    if (matchesAny(PRIVATE_DOCUMENT_PATTERNS, path)) {
      return 'document-private'
    }

    return 'ignore'
  }

  if (pathname.startsWith('/_next/static/')) {
    return 'static'
  }

  if (pathname.startsWith('/_next/image') || pathname.startsWith('/brand/') || pathname.startsWith('/pwa/')) {
    return 'image'
  }

  return 'ignore'
}

/**
 * Key of a page in `lanzate-docs-v1`: origin + path, no query, no hash, no trailing slash. The locale stays in the
 * path (`/es/dashboard` and `/en/dashboard` are two entries).
 */
export function documentCacheKey(url: string): string {
  const parsed = new URL(url)

  return `${parsed.origin}${stripTrailingSlash(parsed.pathname)}`
}

/**
 * The bare home of a store (`/es/stores/shop`, or `/stores/shop`) redirects the owner to `.../operations`, and a
 * redirect is never saved. Returns that `operations` path (same locale prefix) for the bare home, `null` for any
 * other path, so the worker can answer with the saved `operations` page when the network is down.
 */
export function storeHomeToOperationsPath(pathname: string): string | null {
  const clean = stripTrailingSlash(pathname)
  const { locale, path } = splitLocalePath(clean)

  if (!/^\/stores\/[^/]+$/.test(path)) {
    return null
  }

  return `${locale ? `/${locale}` : ''}${path}/operations`
}

/** Path of the "no connection" screen for a locale (`/es/offline`). */
export function offlineFallbackPath(locale: OfflineLocale | null | undefined): string {
  return `/${locale ?? OFFLINE_DEFAULT_LOCALE}${OFFLINE_PAGE_PATH}`
}

/**
 * Which saved page answers a navigation when the network failed. Returns a path from `cachedPaths` (or the "no
 * connection" path, which may not be saved yet) in this order:
 * 1. the same route with the requested locale;
 * 2. no locale in the request (`/dashboard`, the manifest `start_url`): the route in the saved owner locale;
 * 3. the same route in the other locale;
 * 4. `/<locale>/offline`.
 */
export function pickCachedDocument(input: {
  requestPath: string
  cachedPaths: readonly string[]
  ownerLocale: OfflineLocale | null
}): string {
  const cached = new Set(input.cachedPaths.map(stripTrailingSlash))
  const { locale, path } = splitLocalePath(input.requestPath)

  if (locale && cached.has(`/${locale}${path}`)) {
    return `/${locale}${path}`
  }

  if (!locale && input.ownerLocale && cached.has(`/${input.ownerLocale}${path}`)) {
    return `/${input.ownerLocale}${path}`
  }

  for (const other of OFFLINE_LOCALES) {
    if (other !== locale && cached.has(`/${other}${path}`)) {
      return `/${other}${path}`
    }
  }

  return offlineFallbackPath(locale ?? input.ownerLocale)
}

export interface CacheableResponseLike {
  status: number
  type: string
  redirected: boolean
  headers: { get(name: string): string | null }
}

/**
 * Whether a navigation or precache response may be saved as a page: a plain 200 HTML answer. Redirections (a login
 * redirect must never be saved under a private route), `opaqueredirect`, status 0 and any other status are not.
 */
export function isCacheableDocumentResponse(response: CacheableResponseLike): boolean {
  if (response.redirected || response.type === 'opaqueredirect' || response.status === 0) {
    return false
  }

  if (response.status !== 200) {
    return false
  }

  return (response.headers.get('content-type') ?? '').toLowerCase().includes('text/html')
}
