/**
 * Resolve Auth Redirect Tests
 *
 * resolveAuthRedirect is the one rule every step of signing in uses for
 * `?redirect=` (sales-bajo-checkout-unused-settings.md, part B). It accepts a
 * path of this site or the full https address of a page on the app's domain
 * or one of its stores, and nothing else — so the login can bring a buyer
 * back to a store on its own subdomain without becoming an open redirect.
 */

import { describe, expect, it } from 'bun:test'

import { resolveAuthRedirect, safeAuthRedirectValue, withQueryParam } from '@/features/auth/utils/resolve-auth-redirect'

const PROD = { appUrl: 'https://lanzate.app', rootDomain: 'lanzate.app' }
const DEV = { appUrl: 'http://localhost:3000', rootDomain: 'lanzate.app' }

describe('resolveAuthRedirect — paths', () => {
  it('accepts a path of this site', () => {
    expect(resolveAuthRedirect('/dashboard', PROD)).toEqual({ kind: 'path', value: '/dashboard' })
    expect(resolveAuthRedirect('/s/shop/checkout?x=1', PROD)).toEqual({ kind: 'path', value: '/s/shop/checkout?x=1' })
  })

  it('rejects paths a browser reads as another site', () => {
    expect(resolveAuthRedirect('//evil.com', PROD)).toBeNull()
    expect(resolveAuthRedirect('//evil.com/s/shop', PROD)).toBeNull()
    expect(resolveAuthRedirect('/\\evil.com', PROD)).toBeNull()
  })

  it('rejects control characters', () => {
    expect(resolveAuthRedirect('/\tevil', PROD)).toBeNull()
    expect(resolveAuthRedirect('/a\nb', PROD)).toBeNull()
  })

  it('rejects empty and missing values', () => {
    expect(resolveAuthRedirect('', PROD)).toBeNull()
    expect(resolveAuthRedirect(undefined, PROD)).toBeNull()
    expect(resolveAuthRedirect(null, PROD)).toBeNull()
  })
})

describe('resolveAuthRedirect — full addresses (production)', () => {
  it('accepts the root domain and its store subdomains over https', () => {
    expect(resolveAuthRedirect('https://lanzate.app/es/dashboard', PROD)).toEqual({ kind: 'url', value: 'https://lanzate.app/es/dashboard' })
    expect(resolveAuthRedirect('https://shop.lanzate.app/es/s/shop/products/a?mp=ok', PROD)).toEqual({
      kind: 'url',
      value: 'https://shop.lanzate.app/es/s/shop/products/a?mp=ok',
    })
  })

  it('matches the host case-insensitively', () => {
    expect(resolveAuthRedirect('https://Shop.Lanzate.App/es', PROD)?.kind).toBe('url')
  })

  it('rejects other sites, look-alike hosts and hosts hidden in the query', () => {
    expect(resolveAuthRedirect('https://evil.com', PROD)).toBeNull()
    expect(resolveAuthRedirect('https://lanzate.app.evil.com/es', PROD)).toBeNull()
    expect(resolveAuthRedirect('https://evillanzate.app/es', PROD)).toBeNull()
    expect(resolveAuthRedirect('https://evil.com/?next=https://lanzate.app', PROD)).toBeNull()
    expect(resolveAuthRedirect('https://lanzate.app@evil.com/', PROD)).toBeNull()
    expect(resolveAuthRedirect('https://user:pass@shop.lanzate.app/', PROD)).toBeNull()
  })

  it('rejects http in production and non-http schemes', () => {
    expect(resolveAuthRedirect('http://shop.lanzate.app/es', PROD)).toBeNull()
    expect(resolveAuthRedirect('javascript:alert(1)', PROD)).toBeNull()
    expect(resolveAuthRedirect('data:text/html,hi', PROD)).toBeNull()
    expect(resolveAuthRedirect('ftp://lanzate.app/', PROD)).toBeNull()
    expect(resolveAuthRedirect('evil.com', PROD)).toBeNull()
  })
})

describe('resolveAuthRedirect — development', () => {
  it('accepts http on localhost and its subdomains when the app runs on http://localhost', () => {
    expect(resolveAuthRedirect('http://localhost:3000/es/s/shop/checkout', DEV)?.kind).toBe('url')
    expect(resolveAuthRedirect('http://shop.localhost:3000/es/s/shop', DEV)?.kind).toBe('url')
  })

  it('still rejects other hosts', () => {
    expect(resolveAuthRedirect('http://evil:3000/', DEV)).toBeNull()
    expect(resolveAuthRedirect('http://evil.com/', DEV)).toBeNull()
  })

  it('rejects http for the production domain even in development', () => {
    expect(resolveAuthRedirect('http://shop.lanzate.app/', DEV)).toBeNull()
  })
})

describe('safeAuthRedirectValue', () => {
  it('returns the checked value or undefined', () => {
    expect(safeAuthRedirectValue('/s/shop', PROD)).toBe('/s/shop')
    expect(safeAuthRedirectValue('https://shop.lanzate.app/es', PROD)).toBe('https://shop.lanzate.app/es')
    expect(safeAuthRedirectValue('https://evil.com', PROD)).toBeUndefined()
  })
})

describe('withQueryParam', () => {
  it('adds a param to a path, keeping its query', () => {
    expect(withQueryParam('/es/profile/my-orders', 'claimed', '2')).toBe('/es/profile/my-orders?claimed=2')
    expect(withQueryParam('/es/s/shop/my-orders?x=1', 'claimed', '2')).toBe('/es/s/shop/my-orders?x=1&claimed=2')
  })

  it('adds a param to a full address', () => {
    expect(withQueryParam('https://shop.lanzate.app/es/s/shop/my-orders?x=1', 'claimed', '3')).toBe(
      'https://shop.lanzate.app/es/s/shop/my-orders?x=1&claimed=3',
    )
  })
})
