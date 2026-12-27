/**
 * Task Group 3 — CheckoutSuccessOverlay proper dialog behavior (5 tests)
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

  it('renders as a labelled dialog (the global Dialog, portaled to the body)', () => {
    render(<CheckoutSuccessOverlay result={result} onClose={mock()} />)
    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).toBeTruthy()
    expect(dialog?.getAttribute('aria-labelledby')).toBeTruthy()
  })

  it('has a Done button that calls onClose', () => {
    const onClose = mock()
    render(<CheckoutSuccessOverlay result={result} onClose={onClose} />)
    const button = [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes('successDone') || b.textContent?.includes('Listo') || b.textContent?.includes('Done'))
    expect(button).toBeTruthy()
    act(() => { (button as HTMLButtonElement).click() })
    expect(onClose).toHaveBeenCalled()
  })

  it('renders an aria-live="assertive" region inside the overlay', () => {
    render(<CheckoutSuccessOverlay result={result} onClose={mock()} />)
    const liveRegion = document.body.querySelector('[aria-live="assertive"]')
    expect(liveRegion).toBeTruthy()
  })
})
