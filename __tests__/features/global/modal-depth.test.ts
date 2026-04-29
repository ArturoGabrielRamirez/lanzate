/**
 * Task Group 1 — Universal Modal Shortcut Blocking (4 tests)
 *
 * Verifies that modalDepth correctly accumulates depth and that
 * useModalShortcutBlock() mirrors DialogContent mount/unmount lifecycle.
 */

import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'bun:test'

import { modalDepth } from '@/features/global/stores/modal-depth'
import { useModalShortcutBlock } from '@/features/global/hooks/use-modal-shortcut-block'

beforeEach(() => {
  while (modalDepth.get() > 0) modalDepth.pop()
})

describe('modalDepth + useModalShortcutBlock', () => {
  it('increments depth on mount and decrements on unmount (DialogContent-like behavior)', () => {
    expect(modalDepth.get()).toBe(0)
    const { unmount } = renderHook(() => useModalShortcutBlock())
    expect(modalDepth.get()).toBe(1)
    unmount()
    expect(modalDepth.get()).toBe(0)
  })

  it('nested modals accumulate depth > 1 and resolve to 0 after both unmount', () => {
    const { unmount: unmount1 } = renderHook(() => useModalShortcutBlock())
    const { unmount: unmount2 } = renderHook(() => useModalShortcutBlock())
    expect(modalDepth.get()).toBe(2)
    unmount1()
    expect(modalDepth.get()).toBe(1)
    unmount2()
    expect(modalDepth.get()).toBe(0)
  })

  it('pop() clamps at 0 — depth never goes negative', () => {
    modalDepth.pop()
    expect(modalDepth.get()).toBe(0)
  })

  it('handler that checks modalDepth.get() > 0 is blocked while a modal is open', () => {
    const handler = () => (modalDepth.get() > 0 ? 'blocked' : 'fired')
    expect(handler()).toBe('fired')
    const { unmount } = renderHook(() => useModalShortcutBlock())
    expect(handler()).toBe('blocked')
    unmount()
    expect(handler()).toBe('fired')
  })
})
