/**
 * Task Group 5 — useMultiStepFormKeyboard (5 tests)
 *
 * Verifies Enter/Escape routing for multi-step forms.
 * Does NOT check modalDepth — the form dialog itself pushes depth to 1,
 * so the hook relies only on the `disabled` flag.
 */

import { renderHook } from '@testing-library/react'
import { describe, it, expect, mock, beforeEach } from 'bun:test'

import { useMultiStepFormKeyboard } from '@/features/global/hooks/use-multi-step-form-keyboard'

const mockHotkeys: Record<string, ((e: { preventDefault: () => void }) => void)[]> = {}
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: (e: { preventDefault: () => void }) => void) => {
    if (!mockHotkeys[keys]) mockHotkeys[keys] = []
    mockHotkeys[keys].push(callback)
  },
}))

const fireKey = (key: string) =>
  mockHotkeys[key]?.forEach((cb) => cb({ preventDefault: () => {} }))

const baseProps = {
  totalSteps: 3,
  isStepValid: {},
  onNext: mock(),
  onBack: mock(),
  onClose: mock(),
  onSubmit: mock(),
}

beforeEach(() => {
  for (const key in mockHotkeys) delete mockHotkeys[key]
  baseProps.onNext = mock()
  baseProps.onBack = mock()
  baseProps.onClose = mock()
  baseProps.onSubmit = mock()
})

describe('useMultiStepFormKeyboard', () => {
  it('Enter on a non-final valid step calls onNext', () => {
    renderHook(() => useMultiStepFormKeyboard({ ...baseProps, step: 1 }))
    fireKey('enter')
    expect(baseProps.onNext).toHaveBeenCalledTimes(1)
    expect(baseProps.onSubmit).not.toHaveBeenCalled()
  })

  it('Enter on the final step calls onSubmit', () => {
    renderHook(() => useMultiStepFormKeyboard({ ...baseProps, step: 3 }))
    fireKey('enter')
    expect(baseProps.onSubmit).toHaveBeenCalledTimes(1)
    expect(baseProps.onNext).not.toHaveBeenCalled()
  })

  it('Enter on a non-final step with isStepValid[step]=false does nothing', () => {
    renderHook(() =>
      useMultiStepFormKeyboard({
        ...baseProps,
        step: 1,
        isStepValid: { 1: false },
      }),
    )
    fireKey('enter')
    expect(baseProps.onNext).not.toHaveBeenCalled()
    expect(baseProps.onSubmit).not.toHaveBeenCalled()
  })

  it('Escape on step 1 calls onClose', () => {
    renderHook(() => useMultiStepFormKeyboard({ ...baseProps, step: 1 }))
    fireKey('escape')
    expect(baseProps.onClose).toHaveBeenCalledTimes(1)
    expect(baseProps.onBack).not.toHaveBeenCalled()
  })

  it('Escape on step > 1 calls onBack', () => {
    renderHook(() => useMultiStepFormKeyboard({ ...baseProps, step: 2 }))
    fireKey('escape')
    expect(baseProps.onBack).toHaveBeenCalledTimes(1)
    expect(baseProps.onClose).not.toHaveBeenCalled()
  })

  it('disabled=true: Enter and Escape do not fire any callback', () => {
    renderHook(() =>
      useMultiStepFormKeyboard({ ...baseProps, step: 1, disabled: true }),
    )
    fireKey('enter')
    fireKey('escape')
    expect(baseProps.onNext).not.toHaveBeenCalled()
    expect(baseProps.onClose).not.toHaveBeenCalled()
  })
})
