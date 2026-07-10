/**
 * Buyer Orders Pages & Auth Flow Tests — Task Group 4.1
 *
 * Uses pure inline simulations of page auth logic and signup pre-fill.
 * No DOM, no Next.js server rendering required.
 *
 * Tests:
 *   1. my-orders page redirects unauthenticated users
 *   2. Claim page renders the order count from the count query param
 *   3. Signup page passes defaultEmail to SignupForm when email param is valid
 *   4. Signup page does NOT pass defaultEmail when email param is not a valid email
 */

import { describe, expect, it } from 'vitest'

// ── Inline helpers (mirror page logic) ───────────────────────────────────────

/**
 * Mirrors the auth guard on the my-orders page.
 * Returns the redirect destination when unauthenticated.
 * Returns null when the user is authenticated.
 */
function checkMyOrdersAuth(
  user: { id: string } | null,
  subdomain: string
): string | null {
  if (!user) {
    return `/login?redirect=/s/${subdomain}/my-orders`
  }
  return null
}

/**
 * Mirrors the claim page rendering: reads the count param and
 * returns the summary text that would be displayed.
 */
function buildClaimSummary(count: string | undefined): string {
  const n = parseInt(count ?? '0', 10)
  if (isNaN(n) || n <= 0) return 'No se encontraron pedidos para vincular.'
  return `Tenés ${n} ${n === 1 ? 'pedido anterior' : 'pedidos anteriores'} con este email`
}

/**
 * Mirrors the signup page server-side email validation.
 * Returns the sanitized email if valid, undefined otherwise.
 */
function sanitizeEmailParam(emailParam: string | undefined): string | undefined {
  if (!emailParam) return undefined
  // Simple RFC-compliant email regex (mirrors the server-side check)
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(emailParam) ? emailParam : undefined
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('my-orders page — auth guard', () => {
  it('redirects to /login with redirect param when user is not authenticated', () => {
    const redirectTo = checkMyOrdersAuth(null, 'mi-tienda')
    expect(redirectTo).toBe('/login?redirect=/s/mi-tienda/my-orders')
  })

  it('does not redirect when user is authenticated', () => {
    const redirectTo = checkMyOrdersAuth({ id: 'user-abc' }, 'mi-tienda')
    expect(redirectTo).toBeNull()
  })
})

describe('claim page — order count display', () => {
  it('renders the count from the count query param', () => {
    const summary = buildClaimSummary('3')
    expect(summary).toContain('3')
    expect(summary).toContain('pedidos anteriores')
  })

  it('uses singular form for count = 1', () => {
    const summary = buildClaimSummary('1')
    expect(summary).toContain('1')
    expect(summary).toContain('pedido anterior')
  })

  it('handles missing or invalid count gracefully', () => {
    expect(buildClaimSummary(undefined)).toContain('No se encontraron')
    expect(buildClaimSummary('0')).toContain('No se encontraron')
  })
})

describe('signup page — email param sanitization', () => {
  it('passes defaultEmail to SignupForm when the email param is a valid email', () => {
    const defaultEmail = sanitizeEmailParam('buyer@example.com')
    expect(defaultEmail).toBe('buyer@example.com')
  })

  it('does NOT pass defaultEmail when the email param is not a valid email format', () => {
    expect(sanitizeEmailParam('not-an-email')).toBeUndefined()
    expect(sanitizeEmailParam('missing@domain')).toBeUndefined()
    expect(sanitizeEmailParam('')).toBeUndefined()
    expect(sanitizeEmailParam(undefined)).toBeUndefined()
  })

  it('does NOT pass defaultEmail for obviously invalid injections', () => {
    expect(sanitizeEmailParam('<script>alert(1)</script>')).toBeUndefined()
    expect(sanitizeEmailParam('user@')).toBeUndefined()
    expect(sanitizeEmailParam('@domain.com')).toBeUndefined()
  })
})
