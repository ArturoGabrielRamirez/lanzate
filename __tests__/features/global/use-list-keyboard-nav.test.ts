/**
 * Task Group 7 — useListKeyboardNav (6 tests)
 *
 * Verifies ArrowDown/ArrowUp navigation, clamping, onSelect callbacks,
 * items-change reset, and pagination shortcuts.
 */

import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, mock, beforeEach } from 'bun:test'

import { modalDepth } from '@/features/global/stores/modal-depth'
import { useListKeyboardNav } from '@/features/global/hooks/use-list-keyboard-nav'

// Replace on each render (simulates how react-hotkeys-hook updates handlers)
const mockHotkeys: Record<string, (e: { preventDefault: () => void }) => void> = {}
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: (e: { preventDefault: () => void }) => void) => {
    mockHotkeys[keys] = callback
  },
}))

const fireKey = (key: string) =>
  act(() => { mockHotkeys[key]?.({ preventDefault: () => {} }) })

const items = ['apple', 'banana', 'cherry']

beforeEach(() => {
  while (modalDepth.get() > 0) modalDepth.pop()
  for (const key in mockHotkeys) delete (mockHotkeys as Record<string, unknown>)[key]
})

describe('useListKeyboardNav', () => {
  it('ArrowDown increments selectedIndex from null to 0 then to max', () => {
    const { result } = renderHook(() => useListKeyboardNav({ items }))
    expect(result.current.selectedIndex).toBeNull()
    fireKey('arrowdown')
    expect(result.current.selectedIndex).toBe(0)
    fireKey('arrowdown')
    expect(result.current.selectedIndex).toBe(1)
    fireKey('arrowdown')
    expect(result.current.selectedIndex).toBe(2)
    // Clamp at last item
    fireKey('arrowdown')
    expect(result.current.selectedIndex).toBe(2)
  })

  it('ArrowUp decrements selectedIndex and clamps at 0', () => {
    const { result } = renderHook(() => useListKeyboardNav({ items }))
    fireKey('arrowdown')
    fireKey('arrowdown')
    expect(result.current.selectedIndex).toBe(1)
    fireKey('arrowup')
    expect(result.current.selectedIndex).toBe(0)
    // Clamp at 0
    fireKey('arrowup')
    expect(result.current.selectedIndex).toBe(0)
  })

  it('selectedIndex resets to null when items reference changes', () => {
    const { result, rerender } = renderHook(
      ({ items: i }: { items: string[] }) => useListKeyboardNav({ items: i }),
      { initialProps: { items } },
    )
    fireKey('arrowdown')
    expect(result.current.selectedIndex).toBe(0)
    // New array reference triggers reset
    act(() => { rerender({ items: ['x', 'y'] }) })
    expect(result.current.selectedIndex).toBeNull()
  })

  it('onSelect is called with the correct item and index on ArrowDown', () => {
    const onSelect = mock()
    renderHook(() => useListKeyboardNav({ items, onSelect }))
    fireKey('arrowdown')
    expect(onSelect).toHaveBeenCalledWith('apple', 0)
    fireKey('arrowdown')
    expect(onSelect).toHaveBeenCalledWith('banana', 1)
  })

  it('ArrowDown/ArrowUp do not fire when modalDepth > 0', () => {
    const onSelect = mock()
    renderHook(() => useListKeyboardNav({ items, onSelect }))
    modalDepth.push()
    fireKey('arrowdown')
    fireKey('arrowup')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('ArrowDown/ArrowUp do not fire when disabled=true', () => {
    const onSelect = mock()
    renderHook(() => useListKeyboardNav({ items, onSelect, disabled: true }))
    fireKey('arrowdown')
    fireKey('arrowup')
    expect(onSelect).not.toHaveBeenCalled()
  })
})
