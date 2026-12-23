import { DEFAULT_APP_URL } from '@/features/auth/constants/routes'
import {
  STORE_SESSION_NEXT_MAX_LENGTH,
  STORE_SESSION_NOTICE_PARAM,
  STORE_SESSION_START_ROUTE,
} from '@/features/auth/constants/store-session.constants'
import { parseStoreHost } from '@/features/auth/utils/store-session-host'
import type { BuildStorefrontAuthUrlInput } from '@/features/storefront/types/storefront.types'
import { routing } from '@/i18n/routing'

function appBase(appUrl?: string): URL {
  return new URL(appUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_APP_URL)
}

/** "/es/s/shop/checkout" → "/s/shop/checkout": the login page adds its own locale. */
function withoutLocale(pathname: string): string {
  const [, first, ...rest] = pathname.split('/')
  return (routing.locales as readonly string[]).includes(first) ? `/${rest.join('/')}` : pathname
}

/**
 * The way back sent to `start`: the current path and query, without the
 * session notice param (it is a one-time message, not part of the page) and
 * within the length `start` accepts (else only the path, else the locale home).
 */
function buildNextPath(current: URL, locale: string): string {
  const params = new URLSearchParams(current.search)
  let search = current.search
  // Only re-encode the query when there is something to drop
  if (params.has(STORE_SESSION_NOTICE_PARAM)) {
    params.delete(STORE_SESSION_NOTICE_PARAM)
    const query = params.toString()
    search = query ? `?${query}` : ''
  }
  const full = `${current.pathname}${search}`
  if (full.length <= STORE_SESSION_NEXT_MAX_LENGTH) return full
  if (current.pathname.length <= STORE_SESSION_NEXT_MAX_LENGTH) return current.pathname
  return `/${locale}`
}

/**
 * Build Storefront Auth URL
 *
 * The address of the app's existing login or signup page for a buyer on a
 * store page, with a way back to exactly where they were.
 *
 * - Store page on the same host as the app (development's
 *   localhost:3000/es/s/{subdomain}/…, or lanzate.app/s/{subdomain}/…): a
 *   relative /{locale}/{page}?redirect=/s/… link, as it always worked.
 * - Store on its own subdomain (a host that parseStoreHost accepts): the
 *   session is NOT shared between hosts (each host keeps its own cookies), so
 *   the link goes to the store's own /auth/store-session/start, which hands
 *   the root session over to this store (start -> issue -> complete).
 * - Any other host (Vercel previews, other domains): the link as it always
 *   worked, to the root domain's login with the full store address as the way
 *   back. The buyer comes back as a guest.
 */
export function buildStorefrontAuthUrl(input: BuildStorefrontAuthUrlInput): string {
  const { page, locale, currentUrl, appUrl } = input
  const app = appBase(appUrl)
  const current = new URL(currentUrl)

  if (current.host === app.host || !parseStoreHost(current.host, { appUrl })) {
    return buildLegacyStorefrontAuthUrl(input)
  }

  const start = new URL(STORE_SESSION_START_ROUTE, current.origin)
  start.searchParams.set('next', buildNextPath(current, locale))
  start.searchParams.set('locale', locale)
  start.searchParams.set('page', page)
  return start.toString()
}

/**
 * Build Legacy Storefront Auth URL
 *
 * The link as it has always worked (login on the root domain, the buyer comes
 * back to the store as a guest). Kept as its own export so the store session
 * handoff can fall back to it when it cannot run (no secret, not a store host).
 */
export function buildLegacyStorefrontAuthUrl({ page, locale, currentUrl, appUrl }: BuildStorefrontAuthUrlInput): string {
  const app = appBase(appUrl)
  const current = new URL(currentUrl)

  if (current.host === app.host) {
    const back = `${withoutLocale(current.pathname)}${current.search}`
    return `/${locale}/${page}?redirect=${encodeURIComponent(back)}`
  }

  const target = new URL(`/${locale}/${page}`, app)
  target.searchParams.set('redirect', current.toString())
  return target.toString()
}

/**
 * Build Root App URL
 *
 * A page of the app's own panel (e.g. /es/profile/account) as seen from a
 * store page: relative on the same host, absolute to the root domain from a
 * store subdomain (where the proxy would rewrite it to the store).
 */
export function buildRootAppUrl(path: string, currentUrl: string, appUrl?: string): string {
  const app = appBase(appUrl)
  return new URL(currentUrl).host === app.host ? path : new URL(path, app).toString()
}
