/**
 * Task Group 3 — CheckoutSuccessOverlay proper dialog behavior (4 tests)
 *
 * Verifies modalDepth, keyboard dismissal, and ARIA attributes.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test'

import { render, act } from '@/__tests__/helpers/render-with-intl'
import { modalDepth } from '@/features/global/stores/modal-depth'
import { CheckoutSuccessOverlay } from '@/features/sales/components/checkout-success-overlay'

const mockHotkeys: Record<string, (() => void)[]> = {}
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: () => void) => {
    if (!mockHotkeys[keys]) mockHotkeys[keys] = []
    mockHotkeys[keys].push(callback)
  },
}))

const result = { orderId: 'order-test-1', saleNumber: 1, total: 100, itemCount: 2, createdAt: new Date().toISOString(), lifecycleStatus: 'OPEN', paymentStatus: 'PENDING', replayed: false }

beforeEach(() => {
  while (modalDepth.get() > 0) modalDepth.pop()
  for (const key in mockHotkeys) delete mockHotkeys[key]
})

describe('CheckoutSuccessOverlay', () => {
  it('increments modalDepth on mount and decrements on unmount', () => {
    expect(modalDepth.get()).toBe(0)
    const onClose = mock()
    const { unmount } = render(<CheckoutSuccessOverlay result={result} onClose={onClose} />)
    expect(modalDepth.get()).toBe(1)
    unmount()
    expect(modalDepth.get()).toBe(0)
  })

  it('Enter and Space keys call onClose', () => {
    const onClose = mock()
    render(<CheckoutSuccessOverlay result={result} onClose={onClose} />)
    act(() => { mockHotkeys['enter']?.forEach((cb) => cb()) })
    act(() => { mockHotkeys['space']?.forEach((cb) => cb()) })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('renders with role="dialog" and aria-modal="true"', () => {
    const { container } = render(<CheckoutSuccessOverlay result={result} onClose={mock()} />)
    const dialog = container.querySelector('[role="dialog"]')
    expect(dialog).toBeTruthy()
    expect(dialog?.getAttribute('aria-modal')).toBe('true')
  })

  it('renders an aria-live="assertive" region inside the overlay', () => {
    const { container } = render(<CheckoutSuccessOverlay result={result} onClose={mock()} />)
    const liveRegion = container.querySelector('[aria-live="assertive"]')
    expect(liveRegion).toBeTruthy()
  })
})
