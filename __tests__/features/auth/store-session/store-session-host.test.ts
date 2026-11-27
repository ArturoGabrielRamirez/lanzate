/**
 * Store Session Host Tests
 *
 * parseStoreHost is the strict "is this the host of a store?" rule of the
 * store session handoff (spec 4.0.2). It is authentication: a wrong accept
 * could send a session token to a host that is not a store.
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { isAppHost, parseStoreHost } from '@/features/auth/utils/store-session-host'

const LOCAL = { appUrl: 'http://localhost:3000', rootDomain: 'lanzate.app' }
const PROD = { appUrl: 'https://lanzate.app', rootDomain: 'lanzate.app' }

describe('parseStoreHost - local (http://localhost:3000)', () => {
  it('accepts {sub}.localhost on the app port, over http', () => {
    expect(parseStoreHost('test.localhost:3000', LOCAL)).toEqual({
      subdomain: 'test',
      host: 'test.localhost:3000',
      origin: 'http://test.localhost:3000',
    })
  })

  it('normalizes upper case', () => {
    expect(parseStoreHost('X.LocalHost:3000', LOCAL)).toEqual({
      subdomain: 'x',
      host: 'x.localhost:3000',
      origin: 'http://x.localhost:3000',
    })
  })

  it('accepts a subdomain with dashes and digits', () => {
    expect(parseStoreHost('my-shop-2.localhost:3000', LOCAL)?.subdomain).toBe('my-shop-2')
  })

  it.each([
    ['another port', 'test.localhost:4000'],
    ['no port', 'test.localhost'],
    ['the root itself', 'localhost:3000'],
    ['two levels', 'a.b.localhost:3000'],
    ['www', 'www.localhost:3000'],
    ['a production host while running local', 'test.lanzate.app'],
    ['a trailing dot', 'test.localhost.:3000'],
    ['an IP', '127.0.0.1:3000'],
    ['a foreign domain', 'evil.com'],
  ])('rejects %s', (_label, host) => {
    expect(parseStoreHost(host, LOCAL)).toBeNull()
  })
})

describe('parseStoreHost - production (https://lanzate.app)', () => {
  it('accepts {sub}.lanzate.app, over https, with no port', () => {
    expect(parseStoreHost('test.lanzate.app', PROD)).toEqual({
      subdomain: 'test',
      host: 'test.lanzate.app',
      origin: 'https://test.lanzate.app',
    })
  })

  it('normalizes upper case (TEST.Lanzate.APP)', () => {
    expect(parseStoreHost('TEST.Lanzate.APP', PROD)).toEqual({
      subdomain: 'test',
      host: 'test.lanzate.app',
      origin: 'https://test.lanzate.app',
    })
  })

  it('trims surrounding spaces', () => {
    expect(parseStoreHost('  test.lanzate.app ', PROD)?.host).toBe('test.lanzate.app')
  })

  it.each([
    ['the root', 'lanzate.app'],
    ['www', 'www.lanzate.app'],
    ['two levels', 'a.b.lanzate.app'],
    ['a look-alike suffix', 'test.lanzate.app.evil.com'],
    ['a deeper look-alike', 'evil.lanzate.app.attacker.com'],
    ['any port', 'test.lanzate.app:8443'],
    ['port 443', 'test.lanzate.app:443'],
    ['another domain', 'evil.com'],
    ['a vercel preview', 'tenant---rama.vercel.app'],
    ['the .com domain', 'x.lanzate.com'],
    ['user info', 'a@test.lanzate.app'],
    ['user:password info', 'user:pass@test.lanzate.app'],
    ['a trailing dot', 'test.lanzate.app.'],
    ['a leading dash', '-x.lanzate.app'],
    ['a trailing dash', 'x-.lanzate.app'],
    ['an empty subdomain', '.lanzate.app'],
    ['a path', 'test.lanzate.app/evil'],
    ['a space inside', 'bad host.lanzate.app'],
    ['an IPv6 literal', '[::1]:3000'],
    ['an underscore', 'a_b.lanzate.app'],
    ['a 64-character subdomain', `${'a'.repeat(64)}.lanzate.app`],
    ['an empty string', ''],
  ])('rejects %s', (_label, host) => {
    expect(parseStoreHost(host, PROD)).toBeNull()
  })

  it('rejects null and undefined', () => {
    expect(parseStoreHost(null, PROD)).toBeNull()
    expect(parseStoreHost(undefined, PROD)).toBeNull()
  })

  it('accepts a 63-character subdomain (DNS limit)', () => {
    expect(parseStoreHost(`${'a'.repeat(63)}.lanzate.app`, PROD)?.subdomain).toBe('a'.repeat(63))
  })

  it('rejects "localhost" used as the subdomain (the only BASE_DOMAINS entry without a dot)', () => {
    expect(parseStoreHost('localhost.lanzate.app', PROD)).toBeNull()
  })

  it('rejects an invalid app url instead of throwing', () => {
    expect(parseStoreHost('test.lanzate.app', { appUrl: 'not a url', rootDomain: 'lanzate.app' })).toBeNull()
  })
})

describe('parseStoreHost - other root domain', () => {
  it('uses the given rootDomain, not lanzate.app', () => {
    const opts = { appUrl: 'https://example.org', rootDomain: 'example.org' }
    expect(parseStoreHost('shop.example.org', opts)?.origin).toBe('https://shop.example.org')
    expect(parseStoreHost('shop.lanzate.app', opts)).toBeNull()
  })
})

describe('parseStoreHost - defaults from the environment', () => {
  const original = process.env.NEXT_PUBLIC_APP_URL
  afterEach(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = original
  })

  it('reads NEXT_PUBLIC_APP_URL when appUrl is not given', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    expect(parseStoreHost('test.localhost:3000')?.origin).toBe('http://test.localhost:3000')
    expect(parseStoreHost('test.localhost:3001')).toBeNull()
  })

  it('follows a different local port', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:4000'
    expect(parseStoreHost('test.localhost:4000')?.host).toBe('test.localhost:4000')
    expect(parseStoreHost('test.localhost:3000')).toBeNull()
  })
})

describe('isAppHost', () => {
  it('is true only for the exact host of the app url', () => {
    expect(isAppHost('localhost:3000', 'http://localhost:3000')).toBe(true)
    expect(isAppHost('lanzate.app', 'https://lanzate.app')).toBe(true)
  })

  it('compares in lower case', () => {
    expect(isAppHost('LANZATE.app', 'https://lanzate.app')).toBe(true)
  })

  it('is false for a store, another port, a look-alike and empty values', () => {
    expect(isAppHost('test.lanzate.app', 'https://lanzate.app')).toBe(false)
    expect(isAppHost('test.localhost:3000', 'http://localhost:3000')).toBe(false)
    expect(isAppHost('localhost:4000', 'http://localhost:3000')).toBe(false)
    expect(isAppHost('lanzate.app.evil.com', 'https://lanzate.app')).toBe(false)
    expect(isAppHost('', 'https://lanzate.app')).toBe(false)
    expect(isAppHost(null, 'https://lanzate.app')).toBe(false)
    expect(isAppHost(undefined, 'https://lanzate.app')).toBe(false)
  })

  it('is false when the app url is invalid', () => {
    expect(isAppHost('lanzate.app', 'nope')).toBe(false)
  })
})
