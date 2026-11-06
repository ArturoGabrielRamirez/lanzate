/**
 * Keyboard Shortcuts Context Wiring Tests — Task Group 5 (4 tests)
 *
 * Verifies the hook callbacks and status bar context switching
 * without rendering the full app.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test'
import { NextIntlClientProvider } from 'next-intl'

import { renderHook, act, render, screen } from '@/__tests__/helpers/render-with-intl'
import { ShortcutsStatusBar } from '@/features/global/components/keyboard-shortcuts/shortcuts-status-bar'
import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'

// Mock next-intl to avoid translation warnings in tests
mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

// Mock useRouter for navigation tests
const mockPush = mock()
mock.module('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => '/mock-path',
}))

const mockHotkeys: Record<string, Function[]> = {}
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: Function) => {
    if (!mockHotkeys[keys]) mockHotkeys[keys] = []
    mockHotkeys[keys].push(callback)
  }
}))

// Helper to trigger all registered hotkeys for a given combination
const triggerHotkey = (key: string) => {
  mockHotkeys[key]?.forEach(cb => cb({ preventDefault: () => {} }))
}

describe('Keyboard Shortcuts Context Wiring', () => {
  beforeEach(() => {
    // Clear mocks before each test
    for (const key in mockHotkeys) {
      delete mockHotkeys[key]
    }
  })
  it('POS wiring: calls onCheckout when C is pressed and hasCartItems is true', () => {
    const onCheckout = mock()
    renderHook(() =>
      useKeyboardShortcuts({
        isInPos: true,
        hasCartItems: true,
        onCheckout,
      })
    )

    // Trigger mapped 'c' key combo callback directly
    triggerHotkey('c')

    expect(onCheckout).toHaveBeenCalled()
  })

  it('POS wiring: ShortcutsStatusBar switches shortcut set based on hasCartItems', () => {
    // Force bar mode so the contextual status bar renders
    useKeyboardShortcutsStore.setState({ hintMode: 'bar' })

    // Provide a wrapper div for testing library so it avoids document.body
    const div = document.createElement('div')
    const { rerender, getByText, queryByText } = render(
      <ShortcutsStatusBar hasCartItems={false} />,
      { container: document.body.appendChild(div) }
    )

    // Should show search (B) when empty (the next-intl mock above returns each label key)
    expect(getByText('statusBar.search')).toBeTruthy()
    expect(queryByText('statusBar.charge')).toBeNull()

    // Re-render with cart items
    rerender(<ShortcutsStatusBar hasCartItems={true} />)

    // Should show charge (C) when items are in cart
    expect(getByText('statusBar.charge')).toBeTruthy()
  })

  it('Profile wiring: calls onTabChange with correct number when number keys are pressed', () => {
    const onTabChange = mock()
    renderHook(() =>
      useKeyboardShortcuts({
        isInProfile: true,
        onTabChange,
      })
    )

    expect(mockHotkeys['1']).toBeDefined()
    triggerHotkey('1')
    expect(onTabChange).toHaveBeenCalledWith(1)

    expect(mockHotkeys['2']).toBeDefined()
    triggerHotkey('2')
    expect(onTabChange).toHaveBeenCalledWith(2)
  })

  it('Store wiring: calls onSectionChange with correct number when number keys are pressed', () => {
    const onSectionChange = mock()
    renderHook(() =>
      useKeyboardShortcuts({
        isInStore: true,
        onSectionChange,
      })
    )

    expect(mockHotkeys['5']).toBeDefined()
    triggerHotkey('5')
    expect(onSectionChange).toHaveBeenCalledWith(5)
  })
})
