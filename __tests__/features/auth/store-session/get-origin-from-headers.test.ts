/**
 * Get Origin From Headers Tests
 *
 * The pure rule behind getRequestOrigin (spec 4.0.8): the origin the browser
 * asked for, read from x-forwarded-host ?? host and x-forwarded-proto.
 */

import { describe, expect, it } from 'bun:test'

import { getOriginFromHeaders } from '@/features/storefront/utils/get-origin-from-headers'

function h(init: Record<string, string> = {}): Headers {
  return new Headers(init)
}

describe('getOriginFromHeaders - host', () => {
  it('x-forwarded-host wins over host', () => {
    expect(getOriginFromHeaders(h({ 'x-forwarded-host': 'shop.lanzate.app', host: 'internal.vercel.app' }))).toBe('https://shop.lanzate.app')
  })

  it('uses host when there is no x-forwarded-host', () => {
    expect(getOriginFromHeaders(h({ host: 'shop.lanzate.app' }))).toBe('https://shop.lanzate.app')
  })

  it('takes the first value of a list in x-forwarded-host', () => {
    expect(getOriginFromHeaders(h({ 'x-forwarded-host': 'shop.lanzate.app, proxy.internal' }))).toBe('https://shop.lanzate.app')
    expect(getOriginFromHeaders(h({ 'x-forwarded-host': ' shop.lanzate.app ,proxy' }))).toBe('https://shop.lanzate.app')
  })

  it('takes the first value of a list in host', () => {
    expect(getOriginFromHeaders(h({ host: 'a.lanzate.app,b.lanzate.app' }))).toBe('https://a.lanzate.app')
  })

  it('lower-cases the host', () => {
    expect(getOriginFromHeaders(h({ host: 'Shop.LANZATE.app' }))).toBe('https://shop.lanzate.app')
  })

  it('an empty x-forwarded-host falls back to host', () => {
    const headers = { get: (name: string) => ({ 'x-forwarded-host': '', host: 'shop.lanzate.app' } as Record<string, string>)[name] ?? null }
    expect(getOriginFromHeaders(headers)).toBe('https://shop.lanzate.app')
  })

  it('without headers it is http://localhost:3000', () => {
    expect(getOriginFromHeaders(h())).toBe('http://localhost:3000')
  })

  it('keeps the port', () => {
    expect(getOriginFromHeaders(h({ host: 'test.localhost:3000' }))).toBe('http://test.localhost:3000')
  })
})

describe('getOriginFromHeaders - protocol', () => {
  it('uses x-forwarded-proto when present', () => {
    expect(getOriginFromHeaders(h({ host: 'shop.lanzate.app', 'x-forwarded-proto': 'https' }))).toBe('https://shop.lanzate.app')
    expect(getOriginFromHeaders(h({ host: 'shop.lanzate.app', 'x-forwarded-proto': 'http' }))).toBe('http://shop.lanzate.app')
  })

  it('takes the first value of a list in x-forwarded-proto', () => {
    expect(getOriginFromHeaders(h({ host: 'shop.lanzate.app', 'x-forwarded-proto': 'https, http' }))).toBe('https://shop.lanzate.app')
  })

  it('x-forwarded-proto wins even on localhost', () => {
    expect(getOriginFromHeaders(h({ host: 'localhost:3000', 'x-forwarded-proto': 'https' }))).toBe('https://localhost:3000')
  })

  it.each([
    ['localhost', 'localhost:3000'],
    ['localhost without port', 'localhost'],
    ['127.0.0.1', '127.0.0.1:3000'],
    ['a *.localhost store', 'test.localhost:3000'],
    ['a *.localhost store without port', 'test.localhost'],
  ])('without proto: http on %s', (_label, host) => {
    expect(getOriginFromHeaders(h({ host }))).toBe(`http://${host}`)
  })

  it.each([
    ['a store', 'test.lanzate.app'],
    ['the root', 'lanzate.app'],
    ['a look-alike of localhost', 'notlocalhost.com'],
    ['localhost as a sub-label', 'localhost.evil.com'.replace('localhost.', 'x-localhost.')],
  ])('without proto: https on %s', (_label, host) => {
    expect(getOriginFromHeaders(h({ host }))).toBe(`https://${host}`)
  })

  it('an empty x-forwarded-proto falls back to the http/https guess', () => {
    const headers = { get: (name: string) => ({ 'x-forwarded-proto': '', host: 'shop.lanzate.app' } as Record<string, string>)[name] ?? null }
    expect(getOriginFromHeaders(headers)).toBe('https://shop.lanzate.app')
  })
})
