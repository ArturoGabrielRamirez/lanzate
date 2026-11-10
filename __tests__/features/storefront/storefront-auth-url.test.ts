/**
 * Storefront Auth URL Tests
 *
 * From a store page, "Iniciar sesión" / "Crear cuenta" go to the app's
 * existing login / signup page and come back to the same store page
 * (sales-bajo-checkout-unused-settings.md, part B). On a store's own subdomain
 * the proxy rewrites every path to the store, so the link has to point at the
 * root domain; on the app's own host (development, or lanzate.app/s/...) it
 * stays relative, as it always worked.
 */

import { describe, expect, it } from 'bun:test'

import { resolveAuthRedirect } from '@/features/auth/utils/resolve-auth-redirect'
import { buildRootAppUrl, buildStorefrontAuthUrl } from '@/features/storefront/utils/storefront-auth-url'

const PROD_APP = 'https://lanzate.app'
const DEV_APP = 'http://localhost:3000'

describe('buildStorefrontAuthUrl — store on its own subdomain', () => {
  it('goes to the root login with the full store address as the way back', () => {
    const url = buildStorefrontAuthUrl({
      page: 'login',
      locale: 'es',
      currentUrl: 'https://shop.lanzate.app/es/s/shop/products/remera?talle=m',
      appUrl: PROD_APP,
    })
    const parsed = new URL(url)
    expect(parsed.origin).toBe('https://lanzate.app')
    expect(parsed.pathname).toBe('/es/login')
    expect(parsed.searchParams.get('redirect')).toBe('https://shop.lanzate.app/es/s/shop/products/remera?talle=m')
  })

  it('builds the signup link in the buyer locale', () => {
    const url = new URL(buildStorefrontAuthUrl({
      page: 'signup',
      locale: 'en',
      currentUrl: 'https://shop.lanzate.app/en/s/shop/checkout',
      appUrl: PROD_APP,
    }))
    expect(url.pathname).toBe('/en/signup')
    expect(url.searchParams.get('redirect')).toBe('https://shop.lanzate.app/en/s/shop/checkout')
  })

  it('produces a way back the login side accepts', () => {
    const url = new URL(buildStorefrontAuthUrl({
      page: 'login',
      locale: 'es',
      currentUrl: 'https://shop.lanzate.app/es/s/shop/checkout',
      appUrl: PROD_APP,
    }))
    expect(resolveAuthRedirect(url.searchParams.get('redirect'), { appUrl: PROD_APP, rootDomain: 'lanzate.app' })?.kind).toBe('url')
  })
})

describe('buildStorefrontAuthUrl — store on the app host', () => {
  it('stays relative in development, with a locale-free way back', () => {
    expect(buildStorefrontAuthUrl({
      page: 'login',
      locale: 'es',
      currentUrl: 'http://localhost:3000/es/s/shop/checkout',
      appUrl: DEV_APP,
    })).toBe(`/es/login?redirect=${encodeURIComponent('/s/shop/checkout')}`)
  })

  it('keeps the query of the page', () => {
    expect(buildStorefrontAuthUrl({
      page: 'signup',
      locale: 'es',
      currentUrl: 'https://lanzate.app/es/s/shop/orders/o1?mp=success',
      appUrl: PROD_APP,
    })).toBe(`/es/signup?redirect=${encodeURIComponent('/s/shop/orders/o1?mp=success')}`)
  })

  it('leaves a path without a locale as it is', () => {
    expect(buildStorefrontAuthUrl({
      page: 'login',
      locale: 'es',
      currentUrl: 'http://localhost:3000/s/shop',
      appUrl: DEV_APP,
    })).toBe(`/es/login?redirect=${encodeURIComponent('/s/shop')}`)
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
