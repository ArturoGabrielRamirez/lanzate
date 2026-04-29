/**
 * Task Group 4 + 8.5 — Order Detail Action Dialog Shortcuts (5 tests)
 *
 * Verifies that P/E/R/Ctrl+P call their callbacks under the correct guards
 * (modalDepth === 0 and hintMode !== 'disabled').
 */

import { renderHook } from '@testing-library/react'
import { describe, it, expect, mock, beforeEach } from 'bun:test'

import { modalDepth } from '@/features/global/stores/modal-depth'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import { OrderDetailKeyboardShortcutsProvider } from '@/features/sales/components/order-detail/order-detail-keyboard-shortcuts-provider'

const mockHotkeys: Record<string, ((e: { preventDefault: () => void }) => void)[]> = {}
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: (e: { preventDefault: () => void }) => void) => {
    if (!mockHotkeys[keys]) mockHotkeys[keys] = []
    mockHotkeys[keys].push(callback)
  },
}))

mock.module('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mock() }),
}))

const fireKey = (key: string) =>
  mockHotkeys[key]?.forEach((cb) => cb({ preventDefault: () => {} }))

const defaultProps = { ordersHref: '/orders', orderReference: '0001' }

beforeEach(() => {
  while (modalDepth.get() > 0) modalDepth.pop()
  for (const key in mockHotkeys) delete mockHotkeys[key]
  useKeyboardShortcutsStore.setState({ hintMode: 'bar' })
})

describe('OrderDetailKeyboardShortcutsProvider — P/E/R action shortcuts', () => {
  it('P calls onOpenAddPayment when modalDepth === 0 and hintMode !== disabled', () => {
    const onOpenAddPayment = mock()
    renderHook(() =>
      OrderDetailKeyboardShortcutsProvider({ ...defaultProps, onOpenAddPayment })
    )
    fireKey('p')
    expect(onOpenAddPayment).toHaveBeenCalledTimes(1)
  })

  it('E calls onOpenDispatch when modalDepth === 0 and hintMode !== disabled', () => {
    const onOpenDispatch = mock()
    renderHook(() =>
      OrderDetailKeyboardShortcutsProvider({ ...defaultProps, onOpenDispatch })
    )
    fireKey('e')
    expect(onOpenDispatch).toHaveBeenCalledTimes(1)
  })

  it('R calls onOpenRefund when modalDepth === 0 and hintMode !== disabled', () => {
    const onOpenRefund = mock()
    renderHook(() =>
      OrderDetailKeyboardShortcutsProvider({ ...defaultProps, onOpenRefund })
    )
    fireKey('r')
    expect(onOpenRefund).toHaveBeenCalledTimes(1)
  })

  it('P, E, R do NOT fire when modalDepth > 0', () => {
    const onOpenAddPayment = mock()
    const onOpenDispatch = mock()
    const onOpenRefund = mock()
    renderHook(() =>
      OrderDetailKeyboardShortcutsProvider({ ...defaultProps, onOpenAddPayment, onOpenDispatch, onOpenRefund })
    )
    modalDepth.push()
    fireKey('p')
    fireKey('e')
    fireKey('r')
    expect(onOpenAddPayment).not.toHaveBeenCalled()
    expect(onOpenDispatch).not.toHaveBeenCalled()
    expect(onOpenRefund).not.toHaveBeenCalled()
  })

  it('Ctrl+P calls onOpenPrint when modalDepth === 0 and hintMode !== disabled', () => {
    const onOpenPrint = mock()
    renderHook(() =>
      OrderDetailKeyboardShortcutsProvider({ ...defaultProps, onOpenPrint })
    )
    fireKey('ctrl+p')
    expect(onOpenPrint).toHaveBeenCalledTimes(1)
  })
})
