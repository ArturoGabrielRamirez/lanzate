/**
 * Store Session Cookie Merge Tests
 *
 * On the success path of app/auth/store-session/complete, Supabase writes its
 * `sb-...` cookies through `cookies().set` in the same request. When the handler
 * returns, Next (app-route/module.js `finalizeResponse`) rebuilds the Set-Cookie
 * lines with `appendMutableCookies`, mixing the modified cookies with the ones of
 * the response. These tests run that real merge (the real Next functions, the real
 * response of applyStoreSessionDecision) and assert on the FINAL Set-Cookie lines.
 *
 * Includes a documented regression: a deletion with only `maxAge: 0` loses
 * `Max-Age=0` in that merge (behavior of Next). If Next fixes it, that test fails
 * and tells us the `expires: new Date(0)` workaround is no longer needed.
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
// Internal Next paths (no public API for this merge), checked against next 16.4.6. They copy what
// `finalizeResponse` does in next/dist/server/route-modules/app-route/module.js. If a newer Next moves
// them and this import breaks, look for `appendMutableCookies` in node_modules/next/dist/server.
import { RequestCookies } from 'next/dist/compiled/@edge-runtime/cookies'
import {
  MutableRequestCookiesAdapter,
  appendMutableCookies,
} from 'next/dist/server/web/spec-extension/adapters/request-cookies'
import { NextResponse } from 'next/server'

import type { StoreSessionDecision } from '@/features/auth/types/store-session.types'
import {
  applyStoreSessionDecision,
  getStoreSessionLogoutMarkCookieName,
  getStoreSessionStateCookieName,
} from '@/features/auth/utils/store-session-response'

const HTTP_ORIGIN = 'http://test.localhost:3000'
const HTTPS_ORIGIN = 'https://test.lanzate.app'
const EPOCH = 'Thu, 01 Jan 1970 00:00:00 GMT'
const SB_MAX_AGE = 34560000
const SB_0 = 'sb-abcdefgh-auth-token.0'
const SB_1 = 'sb-abcdefgh-auth-token.1'
const SB_VALUE_0 = 'base64-' + 'A'.repeat(3000)
const SB_VALUE_1 = 'B'.repeat(1200)

const CLEAR_ALL: StoreSessionDecision = { location: '/', clearStateCookie: true, clearLogoutMark: true }

let savedApp: string | undefined

beforeEach(() => {
  savedApp = process.env.NEXT_PUBLIC_APP_URL
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
})

afterEach(() => {
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
})

/** What Supabase's setAll does through next/headers cookies(), on the real mutable adapter */
function simulateSupabaseWrites() {
  const mutable = MutableRequestCookiesAdapter.wrap(new RequestCookies(new Headers()))
  const options = { path: '/', maxAge: SB_MAX_AGE, sameSite: 'lax' as const }
  mutable.set(SB_0, SB_VALUE_0, options)
  mutable.set(SB_1, SB_VALUE_1, options)
  return mutable
}

/** What finalizeResponse does: copy the response headers and merge the modified cookies */
function finalSetCookies(res: Response, mutable: ReturnType<typeof simulateSupabaseWrites>): string[] {
  const headers = new Headers(res.headers)
  expect(appendMutableCookies(headers, mutable as never)).toBe(true)
  return headers.getSetCookie()
}

function byName(lines: string[], name: string): string {
  const found = lines.filter((l) => l.startsWith(`${name}=`))
  expect(found.length).toBe(1)
  return found[0]
}

describe.each([
  ['http', HTTP_ORIGIN, false],
  ['https', HTTPS_ORIGIN, true],
])('merge of Supabase cookies with the real decision response (%s)', (_label, origin, secure) => {
  it('keeps both deletions (Expires in the past, same attributes) and the sb- cookies intact', () => {
    const res = applyStoreSessionDecision(CLEAR_ALL, origin)
    const lines = finalSetCookies(res, simulateSupabaseWrites())

    // no duplicates, nothing lost: 2 deletions + 2 sb-
    expect(lines.length).toBe(4)

    for (const name of [getStoreSessionStateCookieName(origin), getStoreSessionLogoutMarkCookieName(origin)]) {
      const line = byName(lines, name)
      expect(line).toContain(`Expires=${EPOCH}`)
      expect(line.startsWith(`${name}=;`)).toBe(true)
      expect(line).toContain('Path=/')
      expect(line).toContain('HttpOnly')
      expect(line).toMatch(/samesite=lax/i)
      expect(line.includes('Secure')).toBe(secure)
      if (name.startsWith('__Host-')) expect(line).not.toContain('Domain=')
    }

    for (const [name, value] of [
      [SB_0, SB_VALUE_0],
      [SB_1, SB_VALUE_1],
    ]) {
      const line = byName(lines, name)
      expect(line).toContain(`${name}=${value};`)
      expect(line).toContain(`Max-Age=${SB_MAX_AGE}`)
      expect(line).toMatch(/samesite=lax/i)
      expect(line).toContain('Path=/')
    }
  })

  it('clearStateCookie alone: only that deletion survives next to the sb- cookies', () => {
    const decision: StoreSessionDecision = { location: '/', clearStateCookie: true }
    const lines = finalSetCookies(applyStoreSessionDecision(decision, origin), simulateSupabaseWrites())
    expect(lines.length).toBe(3)
    expect(byName(lines, getStoreSessionStateCookieName(origin))).toContain(`Expires=${EPOCH}`)
    expect(lines.some((l) => l.startsWith(getStoreSessionLogoutMarkCookieName(origin)))).toBe(false)
  })
})

describe('regression documented: deletion with only maxAge: 0 (Next behavior)', () => {
  it('loses Max-Age=0 in the merge, which is why the deletions also carry Expires', () => {
    // If this test FAILS, Next now keeps Max-Age=0 in the merge: the `expires: new Date(0)` in
    // store-session-response.ts is no longer needed (check, then remove it and this test).
    const res = NextResponse.redirect(new URL('/', 'http://localhost:3000'))
    res.cookies.set('lz-store-session-state', '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 })

    // Without the merge the line still has Max-Age=0 ...
    expect(res.headers.getSetCookie()[0]).toContain('Max-Age=0')

    // ... but after the merge with the mutated cookies it is gone and no Expires replaces it
    const lines = finalSetCookies(res, simulateSupabaseWrites())
    const line = byName(lines, 'lz-store-session-state')
    expect(line).not.toContain('Max-Age=0')
    expect(line).not.toContain('Expires=')
  })
})
