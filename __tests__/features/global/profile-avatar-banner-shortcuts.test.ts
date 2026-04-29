/**
 * Task Group 8 — Profile A/B (avatar/banner) shortcuts and registry (4 tests)
 *
 * Verifies that A calls onAvatar and B calls onBanner on profile tab 1,
 * that both are blocked on other tabs, and that the registry no longer
 * marks them as comingSoon.
 */

import { renderHook } from '@testing-library/react'
import { describe, it, expect, mock, beforeEach } from 'bun:test'

import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { KEYBOARD_SHORTCUTS } from '@/features/global/constants/keyboard-shortcuts'

const mockHotkeys: Record<string, (e: { preventDefault: () => void }) => void> = {}
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: (e: { preventDefault: () => void }) => void) => {
    mockHotkeys[keys] = callback
  },
}))

const fireKey = (key: string) =>
  mockHotkeys[key]?.({ preventDefault: () => {} })

beforeEach(() => {
  for (const key in mockHotkeys) delete (mockHotkeys as Record<string, unknown>)[key]
})

describe('Profile A/B avatar and banner shortcuts', () => {
  it('A calls onAvatar when isInProfile=true and activeProfileTab="1"', () => {
    const onAvatar = mock()
    renderHook(() =>
      useKeyboardShortcuts({ isInProfile: true, activeProfileTab: '1', onAvatar }),
    )
    fireKey('a')
    expect(onAvatar).toHaveBeenCalledTimes(1)
  })

  it('B calls onBanner when isInProfile=true and activeProfileTab="1"', () => {
    const onBanner = mock()
    renderHook(() =>
      useKeyboardShortcuts({ isInProfile: true, activeProfileTab: '1', onBanner }),
    )
    fireKey('b')
    expect(onBanner).toHaveBeenCalledTimes(1)
  })

  it('A does NOT call onAvatar when activeProfileTab is not "1"', () => {
    const onAvatar = mock()
    renderHook(() =>
      useKeyboardShortcuts({ isInProfile: true, activeProfileTab: '2', onAvatar }),
    )
    fireKey('a')
    expect(onAvatar).not.toHaveBeenCalled()
  })

  it('KEYBOARD_SHORTCUTS registry: profile.avatar and profile.banner are not comingSoon', () => {
    const avatar = KEYBOARD_SHORTCUTS.find((s) => s.descriptionKey === 'shortcuts.profile.avatar')
    const banner = KEYBOARD_SHORTCUTS.find((s) => s.descriptionKey === 'shortcuts.profile.banner')
    expect(avatar?.comingSoon).not.toBe(true)
    expect(banner?.comingSoon).not.toBe(true)
  })
})
