/**
 * Keyboard Shortcuts Store Tests
 *
 * Verifies the Zustand store for hint mode:
 * - Default state
 * - setHintMode change
 * - toggleHintMode cycles correctly through 3 modes
 */

import { describe, it, expect, beforeEach } from 'vitest'

import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'

// Reset store state before each test to avoid cross-test state leaks
beforeEach(() => {
  useKeyboardShortcutsStore.setState({ hintMode: 'bar' })
})

describe('useKeyboardShortcutsStore', () => {
  it('should have default hintMode of "bar"', () => {
    const { hintMode } = useKeyboardShortcutsStore.getState()
    expect(hintMode).toBe('bar')
  })

  it('should update hintMode via setHintMode', () => {
    const { setHintMode } = useKeyboardShortcutsStore.getState()
    setHintMode('inline')
    expect(useKeyboardShortcutsStore.getState().hintMode).toBe('inline')
    setHintMode('disabled')
    expect(useKeyboardShortcutsStore.getState().hintMode).toBe('disabled')
    setHintMode('bar')
    expect(useKeyboardShortcutsStore.getState().hintMode).toBe('bar')
  })

  it('should cycle through bar → inline → disabled → bar via toggleHintMode', () => {
    const store = useKeyboardShortcutsStore.getState()
    expect(store.hintMode).toBe('bar')

    store.toggleHintMode()
    expect(useKeyboardShortcutsStore.getState().hintMode).toBe('inline')

    useKeyboardShortcutsStore.getState().toggleHintMode()
    expect(useKeyboardShortcutsStore.getState().hintMode).toBe('disabled')

    useKeyboardShortcutsStore.getState().toggleHintMode()
    expect(useKeyboardShortcutsStore.getState().hintMode).toBe('bar')
  })
})
