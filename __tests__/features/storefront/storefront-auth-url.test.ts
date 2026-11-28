/**
 * Storefront Auth URL Tests
 *
 * From a store page, "Iniciar sesión" / "Crear cuenta" go to the app's login /
 * signup page and come back to the same store page. On the app's own host
 * (development, or lanzate.app/s/...) the link stays relative, as it always
 * worked. On a store's own subdomain the session is NOT shared between hosts,
 * so the link goes to the store's own /auth/store-session/start (the handoff).
 * Any other host (Vercel previews, other domains) keeps the link of today.
 * Pure functions: no database, no network.
 */

import { describe, expect, it } from 'bun:test'

// ROOT_DOMAIN is read when the module loads: pin it so the test does not depend on .env
const savedRootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN
process.env.NEXT_PUBLIC_ROOT_DOMAIN = 'lanzate.app'
const { resolveAuthRedirect } = await import('@/features/auth/utils/resolve-auth-redirect')
const { STORE_SESSION_NEXT_MAX_LENGTH } = await import('@/features/auth/constants/store-session.constants')
const { buildLegacyStorefrontAuthUrl, buildRootAppUrl, buildStorefrontAuthUrl } = await import(
  '@/features/storefront/utils/storefront-auth-url'
)
if (savedRootDomain === undefined) delete process.env.NEXT_PUBLIC_ROOT_DOMAIN
else process.env.NEXT_PUBLIC_ROOT_DOMAIN = savedRootDomain

const PROD_APP = 'https://lanzate.app'
const DEV_APP = 'http://localhost:3000'
const STORE_ORIGIN = 'https://shop.lanzate.app'

function startUrl(currentUrl: string, page: 'login' | 'signup' = 'login', locale = 'es', appUrl = PROD_APP) {
  return new URL(buildStorefrontAuthUrl({ page, locale, currentUrl, appUrl }))
}

describe('buildStorefrontAuthUrl - store on its own subdomain (the handoff)', () => {
  it('goes to the start of the store itself with next, locale and page', () => {
    const url = buildStorefrontAuthUrl({
      page: 'login',
      locale: 'es',
      currentUrl: 'https://shop.lanzate.app/es/s/shop/products/remera?talle=m',
      appUrl: PROD_APP,
    })
    const parsed = new URL(url)
    expect(parsed.origin).toBe(STORE_ORIGIN)
    expect(parsed.pathname).toBe('/auth/store-session/start')
    expect(parsed.searchParams.get('next')).toBe('/es/s/shop/products/remera?talle=m')
    expect(parsed.searchParams.get('locale')).toBe('es')
    expect(parsed.searchParams.get('page')).toBe('login')
    expect([...parsed.searchParams.keys()]).toEqual(['next', 'locale', 'page'])
  })

  it('builds the signup link in the buyer locale', () => {
    const url = startUrl('https://shop.lanzate.app/en/s/shop/checkout', 'signup', 'en')
    expect(url.pathname).toBe('/auth/store-session/start')
    expect(url.searchParams.get('next')).toBe('/en/s/shop/checkout')
    expect(url.searchParams.get('locale')).toBe('en')
    expect(url.searchParams.get('page')).toBe('signup')
  })

  it('local: test.localhost:3000 goes to its own start', () => {
    const url = startUrl('http://test.localhost:3000/es/s/test', 'login', 'es', DEV_APP)
    expect(url.origin).toBe('http://test.localhost:3000')
    expect(url.pathname).toBe('/auth/store-session/start')
    expect(url.searchParams.get('next')).toBe('/es/s/test')
  })

  it('the start address is on the store origin, never on the root', () => {
    const url = startUrl('https://shop.lanzate.app/es')
    expect(url.origin).not.toBe(PROD_APP)
    expect(url.origin).toBe(STORE_ORIGIN)
  })

  it('does not put the full store address nor the root login in the link', () => {
    const href = buildStorefrontAuthUrl({
      page: 'login',
      locale: 'es',
      currentUrl: 'https://shop.lanzate.app/es/s/shop/checkout',
      appUrl: PROD_APP,
    })
    expect(href).not.toContain('redirect=')
    expect(href).not.toContain(encodeURIComponent('https://shop.lanzate.app'))
  })
})

describe('buildStorefrontAuthUrl - hosts that are not a store: the link of today', () => {
  it('a Vercel preview (tenant---rama.vercel.app) goes to the root login with the full address as the way back', () => {
    const url = new URL(
      buildStorefrontAuthUrl({
        page: 'login',
        locale: 'es',
        currentUrl: 'https://tenant---rama.vercel.app/es/s/tenant/products/remera?talle=m',
        appUrl: PROD_APP,
      }),
    )
    expect(url.origin).toBe(PROD_APP)
    expect(url.pathname).toBe('/es/login')
    expect(url.searchParams.get('redirect')).toBe('https://tenant---rama.vercel.app/es/s/tenant/products/remera?talle=m')
  })

  it('x.lanzate.com (another domain) goes to the root login with the full address as the way back', () => {
    const url = new URL(
      buildStorefrontAuthUrl({
        page: 'signup',
        locale: 'en',
        currentUrl: 'https://x.lanzate.com/en/s/x/checkout',
        appUrl: PROD_APP,
      }),
    )
    expect(url.origin).toBe(PROD_APP)
    expect(url.pathname).toBe('/en/signup')
    expect(url.searchParams.get('redirect')).toBe('https://x.lanzate.com/en/s/x/checkout')
  })

  it('produces a way back the login side accepts for a store host', () => {
    const url = new URL(
      buildLegacyStorefrontAuthUrl({
        page: 'login',
        locale: 'es',
        currentUrl: 'https://shop.lanzate.app/es/s/shop/checkout',
        appUrl: PROD_APP,
      }),
    )
    expect(resolveAuthRedirect(url.searchParams.get('redirect'), { appUrl: PROD_APP, rootDomain: 'lanzate.app' })?.kind).toBe('url')
  })

  it('a second-level subdomain does not go through the handoff', () => {
    const url = startUrl('https://a.b.lanzate.app/es/s/b')
    expect(url.pathname).toBe('/es/login')
    expect(url.origin).toBe(PROD_APP)
  })

  it('a store host on another port in local does not go through the handoff', () => {
    const url = new URL(
      buildStorefrontAuthUrl({
        page: 'login',
        locale: 'es',
        currentUrl: 'http://test.localhost:4000/es/s/test',
        appUrl: DEV_APP,
      }),
    )
    expect(url.origin).toBe(DEV_APP)
    expect(url.pathname).toBe('/es/login')
  })
})

describe('buildLegacyStorefrontAuthUrl', () => {
  it('on a store host: root login with the full store address as the way back', () => {
    const url = new URL(
      buildLegacyStorefrontAuthUrl({
        page: 'login',
        locale: 'es',
        currentUrl: 'https://shop.lanzate.app/es/s/shop/products/remera?talle=m',
        appUrl: PROD_APP,
      }),
    )
    expect(url.origin).toBe(PROD_APP)
    expect(url.pathname).toBe('/es/login')
    expect(url.searchParams.get('redirect')).toBe('https://shop.lanzate.app/es/s/shop/products/remera?talle=m')
  })

  it('on the app host: relative, with a locale-free way back', () => {
    expect(
      buildLegacyStorefrontAuthUrl({
        page: 'signup',
        locale: 'en',
        currentUrl: 'https://lanzate.app/en/s/shop/orders/o1?mp=success',
        appUrl: PROD_APP,
      }),
    ).toBe(`/en/signup?redirect=${encodeURIComponent('/s/shop/orders/o1?mp=success')}`)
  })

  it('never points at start', () => {
    expect(
      buildLegacyStorefrontAuthUrl({
        page: 'login',
        locale: 'es',
        currentUrl: 'https://shop.lanzate.app/es',
        appUrl: PROD_APP,
      }),
    ).not.toContain('/auth/store-session/start')
  })
})

describe('buildStorefrontAuthUrl - store on the app host (unchanged)', () => {
  it('stays relative in development, with a locale-free way back', () => {
    expect(
      buildStorefrontAuthUrl({
        page: 'login',
        locale: 'es',
        currentUrl: 'http://localhost:3000/es/s/shop/checkout',
        appUrl: DEV_APP,
      }),
    ).toBe(`/es/login?redirect=${encodeURIComponent('/s/shop/checkout')}`)
  })

  it('keeps the query of the page', () => {
    expect(
      buildStorefrontAuthUrl({
        page: 'signup',
        locale: 'es',
        currentUrl: 'https://lanzate.app/es/s/shop/orders/o1?mp=success',
        appUrl: PROD_APP,
      }),
    ).toBe(`/es/signup?redirect=${encodeURIComponent('/s/shop/orders/o1?mp=success')}`)
  })

  it('leaves a path without a locale as it is', () => {
    expect(
      buildStorefrontAuthUrl({
        page: 'login',
        locale: 'es',
        currentUrl: 'http://localhost:3000/s/shop',
        appUrl: DEV_APP,
      }),
    ).toBe(`/es/login?redirect=${encodeURIComponent('/s/shop')}`)
  })

  it('same host is identical to the legacy link, auth_notice included (it is only dropped in the handoff)', () => {
    const input = {
      page: 'login' as const,
      locale: 'es',
      currentUrl: 'https://lanzate.app/es/s/shop/x?auth_notice=store_session_failed',
      appUrl: PROD_APP,
    }
    expect(buildStorefrontAuthUrl(input)).toBe(buildLegacyStorefrontAuthUrl(input))
  })
})

describe('buildRootAppUrl', () => {
  it('is relative on the app host and absolute from a store subdomain', () => {
    expect(buildRootAppUrl('/es/profile/account', 'https://lanzate.app/es/s/shop/profile', PROD_APP)).toBe('/es/profile/account')
    expect(buildRootAppUrl('/es/profile/account', 'https://shop.lanzate.app/es/s/shop/profile', PROD_APP)).toBe(
      'https://lanzate.app/es/profile/account',
    )
  })
})

describe('buildStorefrontAuthUrl - auth_notice stays out of next', () => {
  function nextOf(search: string, pathname = '/es') {
    return startUrl(`${STORE_ORIGIN}${pathname}${search}`).searchParams.get('next')
  }

  it('drops only auth_notice when it is the only parameter', () => {
    expect(nextOf('?auth_notice=store_session_failed')).toBe('/es')
  })

  it('keeps the rest of the query in order', () => {
    expect(nextOf('?a=1&auth_notice=store_session_failed&b=2')).toBe('/es?a=1&b=2')
  })

  it('drops the parameter when it is repeated', () => {
    expect(nextOf('?auth_notice=x&auth_notice=y')).toBe('/es')
  })

  it('drops the parameter without a value', () => {
    expect(nextOf('?auth_notice')).toBe('/es')
  })

  it('does not touch AUTH_NOTICE (the name is case sensitive)', () => {
    expect(nextOf('?AUTH_NOTICE=x')).toBe('/es?AUTH_NOTICE=x')
  })

  it('does not touch a parameter whose value is auth_notice', () => {
    expect(nextOf('?x=auth_notice')).toBe('/es?x=auth_notice')
  })

  it('does not touch a path that contains auth_notice', () => {
    expect(nextOf('', '/es/auth_notice')).toBe('/es/auth_notice')
  })

  it('a query without the notice is byte for byte the same (no re-encoding)', () => {
    expect(nextOf('?q=a%20b&r=c+d')).toBe('/es?q=a%20b&r=c+d')
    expect(nextOf('?q=a%20b&r=c+d&e=%7E')).toBe('/es?q=a%20b&r=c+d&e=%7E')
  })

  it('keeps a literal plus encoded as %2B when it re-encodes', () => {
    expect(nextOf('?q=a%2Bb&auth_notice=x')).toBe('/es?q=a%2Bb')
  })

  it('no fragment travels in next', () => {
    expect(nextOf('?auth_notice=x#frag')).toBe('/es')
  })
})

describe('buildStorefrontAuthUrl - next longer than the limit', () => {
  const PATH = '/es/s/shop/p'

  /** A query that makes `pathname + search` exactly `total` characters long */
  function queryFor(pathname: string, total: number) {
    const prefix = '?q='
    return `${prefix}${'a'.repeat(total - pathname.length - prefix.length)}`
  }

  it('the limit comes from the same constant the start schema uses (1024)', () => {
    expect(STORE_SESSION_NEXT_MAX_LENGTH).toBe(1024)
  })

  it('1024 characters of path and query go complete', () => {
    const search = queryFor(PATH, 1024)
    const next = startUrl(`${STORE_ORIGIN}${PATH}${search}`).searchParams.get('next')
    expect(next).toBe(`${PATH}${search}`)
    expect(next).toHaveLength(1024)
  })

  it('1025 characters of path and query: only the path', () => {
    const search = queryFor(PATH, 1025)
    expect(startUrl(`${STORE_ORIGIN}${PATH}${search}`).searchParams.get('next')).toBe(PATH)
  })

  it('a path of 1024 characters with no query goes complete', () => {
    const path = `/${'a'.repeat(1023)}`
    expect(path).toHaveLength(1024)
    expect(startUrl(`${STORE_ORIGIN}${path}`).searchParams.get('next')).toBe(path)
  })

  it('a path of 1025 characters falls back to the home of the locale', () => {
    const path = `/${'a'.repeat(1024)}`
    expect(path).toHaveLength(1025)
    expect(startUrl(`${STORE_ORIGIN}${path}`, 'login', 'en').searchParams.get('next')).toBe('/en')
  })

  it('the notice is dropped before measuring: a 1024 query plus the notice still goes complete', () => {
    const search = queryFor(PATH, 1024)
    const withNotice = `${search}&auth_notice=store_session_failed`
    expect(`${PATH}${withNotice}`.length).toBeGreaterThan(1024)
    const next = startUrl(`${STORE_ORIGIN}${PATH}${withNotice}`).searchParams.get('next')
    expect(next).toBe(`${PATH}${search}`)
    expect(next).toHaveLength(1024)
  })
})
