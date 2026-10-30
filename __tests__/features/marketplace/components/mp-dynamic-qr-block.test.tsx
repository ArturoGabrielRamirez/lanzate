/**
 * MpDynamicQrBlock Polling Tests
 *
 * Verifies polling lifecycle: paid detection, expiry timeout,
 * consecutive error fallback, and cleanup on amount change.
 * Uses fake timers and mocked actions — no network or DB.
 */

import { afterEach, beforeEach, describe, expect, it, jest, mock } from 'bun:test'

mock.module('next-intl', () => ({
  useTranslations: () => (key: string, args?: Record<string, unknown>) => {
    if (args && 'amount' in args) return `paid:${args.amount}`
    return key
  },
}))

mock.module('@/features/marketplace/constants/pos-qr.constants', () => ({
  MP_QR_DEBOUNCE_MS: 0,
  MP_QR_POLL_INTERVAL_MS: 4000,
  MP_QR_POLL_TIMEOUT_MS: 300_000,
  MP_QR_MAX_CONSECUTIVE_ERRORS: 3,
}))

let mockGenerateResult: { hasError: boolean; payload: { qrDataUrl: string; preferenceId: string } | null } = {
  hasError: false,
  payload: { qrDataUrl: 'data:image/png,test', preferenceId: 'pref-1' },
}
let mockCheckResult: { hasError: boolean; payload?: { status: string; paidAmount: number; mpPaymentId?: string } } = {
  hasError: false,
  payload: { status: 'pending', paidAmount: 0 },
}

mock.module('@/features/marketplace/actions/generate-pos-mp-qr.action', () => ({
  generatePosMpQrAction: async () => mockGenerateResult,
}))

mock.module('@/features/marketplace/actions/check-pos-mp-payment.action', () => ({
  checkPosMpPaymentAction: async () => mockCheckResult,
}))

import { act, fireEvent, render } from '@/__tests__/helpers/render-with-intl'
import { MpDynamicQrBlock } from '@/features/marketplace/components/mp-dynamic-qr-block'

async function renderAndGenerate(props: {
  storeId: string
  amount: number
  onClearCart?: () => void
  onQrPaid?: (mpPaymentId?: string, preferenceId?: string) => void
}) {
  const result = render(<MpDynamicQrBlock {...props} />)
  await act(async () => { jest.advanceTimersByTime(50) })
  await act(async () => {})
  return result
}

beforeEach(() => {
  jest.useFakeTimers()
  mockGenerateResult = { hasError: false, payload: { qrDataUrl: 'data:image/png,test', preferenceId: 'pref-1' } }
  mockCheckResult = { hasError: false, payload: { status: 'pending', paidAmount: 0 } }
})

afterEach(() => {
  jest.useRealTimers()
})

describe('MpDynamicQrBlock polling', () => {
  it('transitions to paid state and reports the payment when it is detected', async () => {
    const onClearCart = mock()
    const onQrPaid = mock()
    const { container } = await renderAndGenerate({ storeId: 'store-1', amount: 100, onClearCart, onQrPaid })

    mockCheckResult = { hasError: false, payload: { status: 'paid', paidAmount: 100, mpPaymentId: 'mp-1' } }

    await act(async () => { jest.advanceTimersByTime(4000) })
    await act(async () => {})

    expect(container.textContent).toContain('paid')
    expect(onQrPaid).toHaveBeenCalledTimes(1)
    expect(onQrPaid).toHaveBeenCalledWith('mp-1', 'pref-1')
    // The cart is not cleared by itself: the cashier does it with the button of the paid state
    expect(onClearCart).not.toHaveBeenCalled()
  })

  it('clears the cart when the button of the paid state is clicked', async () => {
    const onClearCart = mock()
    const { container } = await renderAndGenerate({ storeId: 'store-1', amount: 100, onClearCart })

    mockCheckResult = { hasError: false, payload: { status: 'paid', paidAmount: 100, mpPaymentId: 'mp-1' } }

    await act(async () => { jest.advanceTimersByTime(4000) })
    await act(async () => {})

    const clearButton = Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'clearCart')
    expect(clearButton).toBeTruthy()
    fireEvent.click(clearButton as HTMLButtonElement)

    expect(onClearCart).toHaveBeenCalledTimes(1)
  })

  it('transitions to expired state after poll timeout elapses', async () => {
    const { container } = await renderAndGenerate({ storeId: 'store-1', amount: 200 })

    await act(async () => { jest.advanceTimersByTime(300_000) })
    await act(async () => {})

    expect(container.textContent).toContain('expired')
  })

  it('transitions to error state after 3 consecutive check failures', async () => {
    const { container } = await renderAndGenerate({ storeId: 'store-1', amount: 50 })

    mockCheckResult = { hasError: true }

    for (let i = 0; i < 3; i++) {
      await act(async () => { jest.advanceTimersByTime(4000) })
      await act(async () => {})
    }

    expect(container.textContent).toContain('error')
  })

  it('cancels polling and restarts when amount prop changes', async () => {
    const onClearCart = mock()
    const { container, rerender } = await renderAndGenerate({ storeId: 'store-1', amount: 100, onClearCart })

    mockGenerateResult = { hasError: false, payload: { qrDataUrl: 'data:image/png,new', preferenceId: 'pref-2' } }
    mockCheckResult = { hasError: false, payload: { status: 'pending', paidAmount: 0 } }

    await act(async () => {
      rerender(<MpDynamicQrBlock storeId="store-1" amount={200} onClearCart={onClearCart} />)
    })
    await act(async () => { jest.advanceTimersByTime(50) })
    await act(async () => {})

    // Pending poll shouldn't trigger paid
    await act(async () => { jest.advanceTimersByTime(4000) })
    await act(async () => {})

    expect(onClearCart).not.toHaveBeenCalled()
    expect(container.textContent).not.toContain('paid')
  })
})
