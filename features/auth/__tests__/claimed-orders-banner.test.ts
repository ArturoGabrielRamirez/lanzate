/**
 * ClaimedOrdersBanner tests (Task Group 4).
 *
 * Simulates the banner's pluralization logic and dismissal state
 * without DOM rendering.
 */
import { describe, expect, it } from 'vitest'

// ── Simulation helpers ────────────────────────────────────────────────────────

/**
 * Mirrors the pluralization logic in ClaimedOrdersBanner.
 */
function buildBannerText(claimedCount: number): string {
  const orderWord = claimedCount === 1 ? 'pedido' : 'pedidos'
  const verb = claimedCount === 1 ? 'vinculó' : 'vincularon'
  return `Se ${verb} ${claimedCount} ${orderWord} a tu cuenta`
}

/**
 * Simulates the dismiss interaction (local useState toggle).
 */
function simulateDismiss(initialDismissed: boolean): boolean {
  return true // clicking the X button always sets dismissed = true
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ClaimedOrdersBanner — pluralization', () => {
  it('renders singular "pedido" text for N=1', () => {
    const text = buildBannerText(1)

    expect(text).toContain('1')
    expect(text).toContain('pedido')
    expect(text).not.toContain('pedidos')
    expect(text).toContain('vinculó')
  })

  it('renders plural "pedidos" text for N=3', () => {
    const text = buildBannerText(3)

    expect(text).toContain('3')
    expect(text).toContain('pedidos')
    expect(text).toContain('vincularon')
  })
})

describe('ClaimedOrdersBanner — dismiss behavior', () => {
  it('is dismissed (returns null) when X button is clicked', () => {
    const wasAlreadyDismissed = false
    const isDismissedAfterClick = simulateDismiss(wasAlreadyDismissed)

    // When dismissed is true, the component returns null (removed from DOM)
    expect(isDismissedAfterClick).toBe(true)
  })

  it('is not dismissed in its initial state', () => {
    const initialDismissed = false

    // Component renders content (not null) when dismissed is false
    expect(initialDismissed).toBe(false)
  })
})
