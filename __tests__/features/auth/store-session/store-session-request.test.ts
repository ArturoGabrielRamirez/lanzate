/**
 * Store Session Request Tests
 *
 * readStoreSessionRequestBase reads host and origin from the headers, never
 * from request.url (spec 4.0.8), and never throws: a header that cannot be
 * parsed gives an empty host and origin so each step falls into its safe exit.
 */

import { describe, expect, it } from 'bun:test'

import { readStoreSessionRequestBase } from '@/features/auth/utils/store-session-request'

function h(init: Record<string, string>): Headers {
  return new Headers(init)
}

describe('readStoreSessionRequestBase - local', () => {
  it('request.url on localhost with Host test.localhost:3000: host is the header, mismatch is true', () => {
    expect(
      readStoreSessionRequestBase(h({ host: 'test.localhost:3000' }), 'http://localhost:3000/auth/store-session/start?next=/es'),
    ).toEqual({ host: 'test.localhost:3000', origin: 'http://test.localhost:3000', headerMismatch: true })
  })

  it('same host in the header and in request.url: no mismatch', () => {
    expect(readStoreSessionRequestBase(h({ host: 'localhost:3000' }), 'http://localhost:3000/x')).toEqual({
      host: 'localhost:3000',
      origin: 'http://localhost:3000',
      headerMismatch: false,
    })
  })
})

describe('readStoreSessionRequestBase - production', () => {
  it('x-forwarded-host and https win over a request.url of another host', () => {
    expect(
      readStoreSessionRequestBase(
        h({ 'x-forwarded-host': 'test.lanzate.app', 'x-forwarded-proto': 'https', host: 'internal.vercel.app' }),
        'https://internal.vercel.app/auth/store-session/complete?code=x',
      ),
    ).toEqual({ host: 'test.lanzate.app', origin: 'https://test.lanzate.app', headerMismatch: true })
  })

  it('compares in lower case (no false mismatch)', () => {
    expect(readStoreSessionRequestBase(h({ host: 'Test.Lanzate.APP' }), 'https://test.lanzate.app/x')).toEqual({
      host: 'test.lanzate.app',
      origin: 'https://test.lanzate.app',
      headerMismatch: false,
    })
    expect(readStoreSessionRequestBase(h({ host: 'test.lanzate.app' }), 'https://TEST.lanzate.app/x').headerMismatch).toBe(false)
  })

  it('the host never includes a default port', () => {
    const base = readStoreSessionRequestBase(h({ host: 'test.lanzate.app:443', 'x-forwarded-proto': 'https' }), 'https://test.lanzate.app/')
    expect(base.origin).toBe('https://test.lanzate.app')
  })
})

describe('readStoreSessionRequestBase - hostile or broken headers (never throws)', () => {
  const EMPTY = { host: '', origin: '', headerMismatch: false }

  it.each([
    ['a host with a space', 'bad host'],
    ['an unclosed IPv6 bracket', '[::1'],
  ])('Host: %s -> empty host and origin', (_label, host) => {
    expect(() => readStoreSessionRequestBase(h({ host }), 'https://test.lanzate.app/x')).not.toThrow()
    expect(readStoreSessionRequestBase(h({ host }), 'https://test.lanzate.app/x')).toEqual(EMPTY)
  })

  it('a proto with a space -> empty', () => {
    expect(readStoreSessionRequestBase(h({ host: 'test.lanzate.app', 'x-forwarded-proto': 'ht tps' }), 'https://x/')).toEqual(EMPTY)
  })

  it.each([
    ['user info', 'evil@test.lanzate.app'],
    ['a path', 'test.lanzate.app/evil'],
    ['a query', 'test.lanzate.app?x'],
    ['a hash', 'test.lanzate.app#x'],
  ])('Host with %s: origin and host come from the same parse (https://test.lanzate.app)', (_label, host) => {
    const base = readStoreSessionRequestBase(h({ host }), 'https://test.lanzate.app/x')
    expect(base.host).toBe('test.lanzate.app')
    expect(base.origin).toBe('https://test.lanzate.app')
  })

  it('an invalid request.url gives headerMismatch false and keeps host and origin', () => {
    expect(readStoreSessionRequestBase(h({ host: 'test.lanzate.app' }), 'not a url')).toEqual({
      host: 'test.lanzate.app',
      origin: 'https://test.lanzate.app',
      headerMismatch: false,
    })
    expect(readStoreSessionRequestBase(h({ host: 'test.lanzate.app' }), '').headerMismatch).toBe(false)
  })

  it('no headers at all: the default host, not a throw', () => {
    expect(readStoreSessionRequestBase(h({}), 'http://localhost:3000/x')).toEqual({
      host: 'localhost:3000',
      origin: 'http://localhost:3000',
      headerMismatch: false,
    })
  })
})
