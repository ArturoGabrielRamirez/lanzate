/**
 * useHasOpened
 *
 * Latch for lazy pieces that keep state while closed (checkout, drawers, shift panel):
 * - false -> false: never opened, so it is not mounted;
 * - the first `requested = true` turns it on and it stays on when the request goes back to false;
 * - it starts on when `requested` already was true;
 * - it is derived in the same render that asks for it (no frame where the piece is still unmounted).
 */

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'

import { useHasOpened } from '@/features/sales/hooks/use-has-opened'

afterEach(cleanup)

describe('useHasOpened', () => {
  it('false -> false: stays false', () => {
    const { result, rerender } = renderHook(({ requested }) => useHasOpened(requested), {
      initialProps: { requested: false },
    })
    expect(result.current).toBe(false)

    rerender({ requested: false })
    expect(result.current).toBe(false)
  })

  it('turns true on the first request and stays true after the request goes back to false (latch)', () => {
    const { result, rerender } = renderHook(({ requested }) => useHasOpened(requested), {
      initialProps: { requested: false },
    })

    rerender({ requested: true })
    expect(result.current).toBe(true)

    rerender({ requested: false })
    expect(result.current).toBe(true)

    rerender({ requested: true })
    rerender({ requested: false })
    expect(result.current).toBe(true)
  })

  it('starts true when requested already was true', () => {
    const { result, rerender } = renderHook(({ requested }) => useHasOpened(requested), {
      initialProps: { requested: true },
    })
    expect(result.current).toBe(true)

    rerender({ requested: false })
    expect(result.current).toBe(true)
  })

  it('is true in the very render that asks for it (no delayed frame)', () => {
    const seen: boolean[] = []
    const { rerender } = renderHook(
      ({ requested }) => {
        const value = useHasOpened(requested)
        seen.push(value)
        return value
      },
      { initialProps: { requested: false } },
    )
    seen.length = 0

    act(() => rerender({ requested: true }))

    // Every render of that pass already returns true; there is no render that returns false first
    expect(seen.length).toBeGreaterThan(0)
    expect(seen[0]).toBe(true)
    expect(seen.every(Boolean)).toBe(true)
  })
})
