'use client'


import { useRouter as useBProgressRouter } from '@bprogress/next/app'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import { modalDepth } from '@/features/global/stores/modal-depth'
import type { UseGlobalShortcutsConfig } from '@/features/global/types/keyboard-shortcuts.types'
import { useRouter as useIntlRouter } from '@/i18n/navigation'

// Returns true when the user is actively typing in an editable text input.
// ReadOnly inputs (like the POS hidden barcode scan input) are excluded so they don't
// silently swallow global keyboard shortcuts while holding focus in the background.
function isTypingInInput(): boolean {
  const el = document.activeElement
  if (!el) return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'textarea') return !(el as HTMLTextAreaElement).readOnly
  if (tag === 'input') {
    const input = el as HTMLInputElement
    if (input.readOnly) return false
    const textTypes = ['text', 'email', 'password', 'search', 'tel', 'url', 'number', '']
    return textTypes.includes(input.type)
  }
  return false
}

export function useGlobalShortcuts({ disabled = false }: UseGlobalShortcutsConfig = {}) {
  const intlRouter = useIntlRouter()
  // Wrap intl router with bprogress so keyboard shortcut navigation
  // triggers the same top progress bar as clicking a <Link>
  const router = useBProgressRouter({ customRouter: () => intlRouter })
  const rawPathname = usePathname()
  const { theme, setTheme } = useTheme()
  const [helpOpen, setHelpOpen] = useState(false)
  const { toggleHintMode } = useKeyboardShortcutsStore()

  // A — cycle shortcut mode. Skipped on profile page (A = avatar there).
  // enableOnFormTags: true so it fires from the POS readOnly scan input;
  // isTypingInInput() bails when the user is actually editing a real text field.
  useHotkeys(
    'a',
    (e) => {
      if (isTypingInInput() || modalDepth.get() > 0) return
      if (rawPathname.includes('/profile')) return
      e.preventDefault()
      toggleHintMode()
    },
    { enableOnFormTags: true }
  )

  // Ctrl+K — global search (handled by cmdk); register here only to prevent default
  useHotkeys(
    'mod+k',
    (e) => {
      if (disabled || modalDepth.get() > 0) return
      e.preventDefault()
    },
    { enableOnFormTags: true }
  )

  // N — navigate to new sale. Skip on stores list (/stores exactly) where N opens new-store dialog.
  useHotkeys(
    'n',
    (e) => {
      if (isTypingInInput() || disabled || modalDepth.get() > 0) return
      if (/\/stores\/?$/.test(rawPathname)) return
      e.preventDefault()
      router.push('/new-sale')
    },
    { enableOnFormTags: true }
  )

  // D — navigate to dashboard
  useHotkeys(
    'd',
    (e) => {
      if (isTypingInInput() || disabled || modalDepth.get() > 0) return
      e.preventDefault()
      router.push('/dashboard')
    },
    { enableOnFormTags: true }
  )

  // T — navigate to stores
  useHotkeys(
    't',
    (e) => {
      if (isTypingInInput() || disabled || modalDepth.get() > 0) return
      e.preventDefault()
      router.push('/stores')
    },
    { enableOnFormTags: true }
  )

  // P — navigate to profile.
  // Skipped on profile page (P = password there) and order detail page (P = add payment there).
  useHotkeys(
    'p',
    (e) => {
      if (isTypingInInput() || disabled || modalDepth.get() > 0) return
      if (rawPathname.includes('/profile')) return
      if (/\/orders\/[^/]+/.test(rawPathname)) return
      e.preventDefault()
      router.push('/profile')
    },
    { enableOnFormTags: true }
  )

  // I — toggle language (Idioma).
  useHotkeys(
    'i',
    (e) => {
      if (isTypingInInput() || modalDepth.get() > 0) return
      e.preventDefault()
      const segments = rawPathname.split('/')
      segments[1] = segments[1] === 'es' ? 'en' : 'es'
      // Use native window.location to avoid i18n router doubling the prefix
      window.location.href = segments.join('/')
    },
    { enableOnFormTags: true }
  )

  // Y — toggle theme (aspecto visual).
  useHotkeys(
    'y',
    (e) => {
      if (isTypingInInput() || modalDepth.get() > 0) return
      e.preventDefault()
      setTheme(theme === 'dark' ? 'light' : 'dark')
    },
    { enableOnFormTags: true }
  )

  // H — toggle help modal
  useHotkeys(
    'h',
    (e) => {
      if (isTypingInInput() || disabled || modalDepth.get() > 0) return
      e.preventDefault()
      setHelpOpen((prev) => !prev)
    },
    { enableOnFormTags: true }
  )

  // Esc — blur active input to re-enable single letter shortcuts
  useHotkeys(
    'esc',
    () => {
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
      }
    },
    { enableOnFormTags: true }
  )

  return { helpOpen, setHelpOpen }
}
