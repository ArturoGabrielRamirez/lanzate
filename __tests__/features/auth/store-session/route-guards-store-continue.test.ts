/**
 * Route Guards: the "Continue as..." screen
 *
 * `/store-session/continue` is neither a protected route nor an auth route, so
 * the proxy never sends a logged person from it to /dashboard and never asks
 * for a login. `proxy.ts` is not touched; this pins the guards it uses.
 */

import { describe, expect, it } from 'bun:test'

import { isAuthRoute, isProtectedRoute } from '@/features/auth/utils/routeGuards'

describe('route guards for the "Continue as..." screen', () => {
  it.each(['/store-session/continue', '/store-session/continue/', '/store-session/continue?host=x'])(
    '%s is not a protected route',
    (pathname) => {
      expect(isProtectedRoute(pathname)).toBe(false)
    },
  )

  it.each(['/store-session/continue', '/store-session/continue/', '/store-session/continue?host=x'])(
    '%s is not an auth route',
    (pathname) => {
      expect(isAuthRoute(pathname)).toBe(false)
    },
  )

  it('the neighbours stay as they were (the guards still work)', () => {
    expect(isProtectedRoute('/dashboard')).toBe(true)
    expect(isAuthRoute('/login')).toBe(true)
    expect(isAuthRoute('/signup')).toBe(true)
  })
})
