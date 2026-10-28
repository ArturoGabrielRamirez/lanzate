'use client'

import { useTranslations } from 'next-intl'

import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { cartShortcuts, idleShortcuts } from '@/features/global/constants/keyboard-shortcuts'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { ShortcutEntry } from '@/features/global/types/keyboard-shortcuts.types'

interface ShortcutsStatusBarProps {
  hasCartItems?: boolean
}

/**
 * ShortcutsStatusBar
 *
 * Contextual POS shortcut hint bar. Accepts `hasCartItems` as a prop
 * (unlike GlobalShortcutsStatusBar which reads from the Zustand POS store)
 * so it can be used in testing and in POS-specific contexts.
 *
 * - bar mode: renders the floating hint bar with context-aware shortcuts
 * - inline/disabled: renders nothing (GlobalShortcutsStatusBar handles those)
 */
function ShortcutsStatusBar({ hasCartItems = false }: ShortcutsStatusBarProps) {
  const t = useTranslations('shortcuts')
  const { hintMode } = useKeyboardShortcutsStore()

  if (hintMode !== 'bar') return null

  const activeShortcuts: ShortcutEntry[] = hasCartItems ? cartShortcuts : idleShortcuts

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[300] hidden lg:flex">
      <div className="bg-background/70 border border-border/40 shadow-md rounded-full px-4 py-2 flex items-center gap-0 backdrop-blur-md">
        <Typography as="span" variant="eyebrow" weight="medium" className="text-muted-foreground/60 shrink-0 pr-3 mr-3 border-r border-border/40">
          {t('hintModes.shortcutsLabel')}
        </Typography>
        {activeShortcuts.map((shortcut, index) => (
          <span key={index} className="inline-flex items-center">
            {index > 0 && (
              <span className="mx-2.5 text-border/60 text-xs select-none">·</span>
            )}
            <ShortcutHint
              keys={shortcut.keys}
              label={t(shortcut.label as Parameters<typeof t>[0])}
              separator={shortcut.separator}
              variant="outline"
              size="sm"
              force
            />
          </span>
        ))}
      </div>
    </div>
  )
}

export { ShortcutsStatusBar }
