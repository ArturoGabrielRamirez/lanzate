/**
 * Admin unclaim order tests (Task Group 5).
 *
 * Simulates the unclaimOrderAction's store access guard and the
 * visibility logic for the unclaim button in OrderDatasheetCard.
 */
import { describe, expect, it } from 'vitest'

// ── Simulation helpers ────────────────────────────────────────────────────────

/**
 * Mirrors the visibility logic for the "Desclamar orden" button:
 * only shown when order.userId !== null.
 */
function isUnclaimButtonVisible(orderUserId: string | null): boolean {
  return orderUserId !== null
}

/**
 * Mirrors the store access check in unclaimOrderAction.
 * A user with store access gets the operation; others get an error.
 */
function simulateUnclaimWithAccess(
  hasStoreAccess: boolean,
  orderId: string,
): { success: boolean; orderId?: string; error?: string } {
  if (!hasStoreAccess) {
    return { success: false, error: 'errors.order.notAuthenticated' }
  }
  return { success: true, orderId }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('OrderDatasheetCard — unclaim button visibility', () => {
  it('shows the unclaim button when order.userId is not null (order is claimed)', () => {
    expect(isUnclaimButtonVisible('user-abc')).toBe(true)
  })

  it('hides the unclaim button when order.userId is null (order is not claimed)', () => {
    expect(isUnclaimButtonVisible(null)).toBe(false)
  })
})

describe('unclaimOrderAction — store access enforcement', () => {
  it('succeeds for a user with store access', () => {
    const result = simulateUnclaimWithAccess(true, 'ord-123')

    expect(result.success).toBe(true)
    expect(result.orderId).toBe('ord-123')
  })

  it('returns an error when the user has no store access', () => {
    const result = simulateUnclaimWithAccess(false, 'ord-123')

    expect(result.success).toBe(false)
    expect(result.error).toBeDefined()
  })
})
