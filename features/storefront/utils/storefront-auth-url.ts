import type { BuildStorefrontAuthUrlInput } from '@/features/storefront/types/storefront.types'
import { routing } from '@/i18n/routing'

const DEFAULT_APP_URL = 'https://lanzate.app'

function appBase(appUrl?: string): URL {
  return new URL(appUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_APP_URL)
}

/** "/es/s/shop/checkout" → "/s/shop/checkout": the login page adds its own locale. */
function withoutLocale(pathname: string): string {
  const [, first, ...rest] = pathname.split('/')
  return (routing.locales as readonly string[]).includes(first) ? `/${rest.join('/')}` : pathname
}

/**
 * Build Storefront Auth URL
 *
 * The address of the app's existing login or signup page for a buyer on a
 * store page, with `?redirect=` back to exactly where they were.
 *
 * - Store page on the same host as the app (development's
 *   localhost:3000/es/s/{subdomain}/…, or lanzate.app/s/{subdomain}/…): a
 *   relative /{locale}/{page}?redirect=/s/… link, as it always worked.
 * - Store on its own subdomain: the proxy rewrites every path there to the
 *   store, so /login would be a 404. The link goes to the app's root domain
 *   instead, with the full store address as the way back. The session is
 *   shared between the root domain and the stores, so the buyer comes back
 *   signed in. The way back is checked again on the other side (resolveAuthRedirect).
 */
export function buildStorefrontAuthUrl({ page, locale, currentUrl, appUrl }: BuildStorefrontAuthUrlInput): string {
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
