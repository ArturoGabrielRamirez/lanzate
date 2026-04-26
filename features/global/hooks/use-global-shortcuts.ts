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

export function useGlobalShortcuts({ disabled = false }: UseGlobalShortcutsConfig = {}) {
  const intlRouter = useIntlRouter()
  // Wrap intl router with bprogress so keyboard shortcut navigation
  // triggers the same top progress bar as clicking a <Link>
  const router = useBProgressRouter({ customRouter: () => intlRouter })
  const rawPathname = usePathname()
  const { theme, setTheme } = useTheme()
  const [helpOpen, setHelpOpen] = useState(false)
  const { toggleHintMode } = useKeyboardShortcutsStore()

  // A — cycle shortcut mode. Not fired in form inputs. Skipped on profile page (A = avatar there).
  useHotkeys(
    'a',
    (e) => {
      if (modalDepth.get() > 0) return
      if (rawPathname.includes('/profile')) return
      e.preventDefault()
      toggleHintMode()
    },
    { enableOnFormTags: false }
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
      if (disabled || modalDepth.get() > 0) return
      if (/\/stores\/?$/.test(rawPathname)) return
      e.preventDefault()
      router.push('/new-sale')
    },
    { enableOnFormTags: false }
  )

  // D — navigate to dashboard
  useHotkeys(
    'd',
    (e) => {
      if (disabled || modalDepth.get() > 0) return
      e.preventDefault()
      router.push('/dashboard')
    },
    { enableOnFormTags: false }
  )

  // T — navigate to stores
  useHotkeys(
    't',
    (e) => {
      if (disabled || modalDepth.get() > 0) return
      e.preventDefault()
      router.push('/stores')
    },
    { enableOnFormTags: false }
  )

  // P — navigate to profile. Skip on profile page to avoid conflict with P = password shortcut.
  useHotkeys(
    'p',
    (e) => {
      if (disabled || modalDepth.get() > 0) return
      if (rawPathname.includes('/profile')) return
      e.preventDefault()
      router.push('/profile')
    },
    { enableOnFormTags: false }
  )

  // I — toggle language (Idioma). Not fired in form inputs.
  useHotkeys(
    'i',
    (e) => {
      if (modalDepth.get() > 0) return
      e.preventDefault()
      const segments = rawPathname.split('/')
      segments[1] = segments[1] === 'es' ? 'en' : 'es'
      // Use native window.location to avoid i18n router doubling the prefix
      window.location.href = segments.join('/')
    },
    { enableOnFormTags: false }
  )

  // E — toggle theme (Esquema visual). Not fired in form inputs. Skipped on profile page (E = edit there).
  useHotkeys(
    'e',
    (e) => {
      if (modalDepth.get() > 0) return
      if (rawPathname.includes('/profile')) return
      e.preventDefault()
      setTheme(theme === 'dark' ? 'light' : 'dark')
    },
    { enableOnFormTags: false }
  )

  // H — toggle help modal (single letter: disabled in form inputs)
  useHotkeys(
    'h',
    (e) => {
      if (disabled || modalDepth.get() > 0) return
      e.preventDefault()
      setHelpOpen((prev) => !prev)
    },
    { enableOnFormTags: false }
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
