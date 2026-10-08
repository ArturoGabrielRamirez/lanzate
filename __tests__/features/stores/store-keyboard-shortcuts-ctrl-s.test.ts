/**
 * Task Group 8.6 — Ctrl+S Settings Save shortcut (3 tests)
 *
 * Verifies that Ctrl+S clicks [data-settings-save] only when
 * activeTab === 1 (settings) and modalDepth === 0.
 * hintMode does NOT block shortcuts — it only controls visual indicators.
 */

import { renderHook } from '@testing-library/react'
import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test'

import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import { modalDepth } from '@/features/global/stores/modal-depth'
import { StoreKeyboardShortcutsProvider } from '@/features/stores/components/store-keyboard-shortcuts-provider'

// ── Hotkey registry mock ─────────────────────────────────────────────────────
const mockHotkeys: Record<string, ((e: { preventDefault: () => void }) => void)[]> = {}
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: (e: { preventDefault: () => void }) => void) => {
    if (!mockHotkeys[keys]) mockHotkeys[keys] = []
    mockHotkeys[keys].push(callback)
  },
}))

// ── Navigation mocks ─────────────────────────────────────────────────────────
mock.module('@bprogress/next/app', () => ({
  useRouter: () => ({ push: mock() }),
}))
mock.module('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mock() }),
  usePathname: () => '/es/stores/mystore/settings/general',
}))

const fireKey = (key: string) =>
  mockHotkeys[key]?.forEach((cb) => cb({ preventDefault: () => {} }))

// ── DOM helpers ──────────────────────────────────────────────────────────────
function addSaveButton(disabled = false): HTMLButtonElement {
  const btn = document.createElement('button')
  btn.setAttribute('data-settings-save', '')
  if (disabled) btn.setAttribute('disabled', '')
  document.body.appendChild(btn)
  return btn
}

beforeEach(() => {
  while (modalDepth.get() > 0) modalDepth.pop()
  for (const key in mockHotkeys) delete mockHotkeys[key]
  useKeyboardShortcutsStore.setState({ hintMode: 'bar' })
  document.body.innerHTML = ''
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('StoreKeyboardShortcutsProvider — Ctrl+S settings save', () => {
  it('Ctrl+S clicks [data-settings-save] when on settings tab (activeTab === 1)', () => {
    // pathname contains /settings → activeTab === 1
    const clickMock = mock()
    const btn = addSaveButton()
    btn.onclick = clickMock

    renderHook(() => StoreKeyboardShortcutsProvider({ subdomain: 'mystore' }))
    fireKey('ctrl+s')

    expect(clickMock).toHaveBeenCalledTimes(1)
  })

  it('Ctrl+S does NOT click save button when modalDepth > 0', () => {
    const clickMock = mock()
    const btn = addSaveButton()
    btn.onclick = clickMock

    renderHook(() => StoreKeyboardShortcutsProvider({ subdomain: 'mystore' }))
    modalDepth.push()
    fireKey('ctrl+s')

    expect(clickMock).not.toHaveBeenCalled()
  })

  it('Ctrl+S clicks [data-settings-save] regardless of hintMode (hints are visual-only)', () => {
    useKeyboardShortcutsStore.setState({ hintMode: 'disabled' })
    const clickMock = mock()
    const btn = addSaveButton()
    btn.onclick = clickMock

    renderHook(() => StoreKeyboardShortcutsProvider({ subdomain: 'mystore' }))
    fireKey('ctrl+s')

    expect(clickMock).toHaveBeenCalledTimes(1)
  })
})
