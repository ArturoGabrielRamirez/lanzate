'use client'

import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { KEYBOARD_SHORTCUTS } from '@/features/global/constants/keyboard-shortcuts'
import type { CategoryHeadingProps, KeyboardShortcutsHelpProps, ShortcutCategory, ShortcutDefinition, ShortcutListProps } from '@/features/global/types/keyboard-shortcuts.types'
import { Badge } from '@/features/shadcn/components/ui/badge'

/**
 * KeyboardShortcutsHelp
 *
 * Wide dialog (max-w-5xl) with a two-column grid layout:
 * left = global shortcuts, right = context shortcuts (2-col sub-grid).
 * Designed to show all shortcuts without scrolling on standard screens.
 */
function KeyboardShortcutsHelp({ open, onOpenChange, context }: KeyboardShortcutsHelpProps) {
  const t = useTranslations()
  const pathname = usePathname()
  const bodyRef = useRef<HTMLDivElement>(null)

  const categoryHints: Record<ShortcutCategory, string> = {
    global: t('shortcuts.help.categoryHints.global'),
    dashboard: t('shortcuts.help.categoryHints.dashboard'),
    pos: t('shortcuts.help.categoryHints.pos'),
    profile: t('shortcuts.help.categoryHints.profile'),
    store: t('shortcuts.help.categoryHints.store'),
  }
  const categoryNames: Record<ShortcutCategory, string> = {
    global: t('shortcuts.categories.global'),
    dashboard: t('shortcuts.categories.dashboard'),
    pos: t('shortcuts.categories.pos'),
    profile: t('shortcuts.categories.profile'),
    store: t('shortcuts.categories.store'),
  }

  const activeContext = context ?? detectContext(pathname)

  const globalShortcuts = KEYBOARD_SHORTCUTS.filter((s) => s.category === 'global')
  const contextShortcuts = activeContext
    ? KEYBOARD_SHORTCUTS.filter((s) => s.category === activeContext)
    : []

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-6xl p-0 gap-0 flex flex-col max-h-[90vh]"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          bodyRef.current?.focus()
        }}
      >
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <kbd className="px-2 py-1 text-xs font-semibold bg-muted border border-border rounded">H</kbd>
            {t('shortcuts.help.title')}
          </DialogTitle>
        </DialogHeader>

        {/* Body: flex-1 so header stays pinned, scrolls only when content exceeds viewport */}
        <div
          ref={bodyRef}
          tabIndex={0}
          className="flex-1 min-h-0 overflow-y-auto focus:outline-none"
        >
          {/* Warning */}
          <div className="px-6 pt-4 pb-0">
            <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
              <span className="mt-0.5">⚠️</span>
              <p>{t('shortcuts.help.inputWarning')}</p>
            </div>
          </div>

          {/* Grid layout: global | context */}
          <div className={activeContext ? 'grid grid-cols-1 divide-y divide-border sm:grid-cols-[300px_1fr] sm:divide-x sm:divide-y-0' : 'max-w-sm mx-auto'}>

            {/* Left column: Global shortcuts */}
            <div className="p-6 flex flex-col gap-4">
              <CategoryHeading label={categoryHints.global} hint={categoryNames.global} />
              <ShortcutList shortcuts={globalShortcuts} t={t} columns={1} />
            </div>

            {/* Right column: Context shortcuts (2-col sub-grid) */}
            {activeContext && contextShortcuts.length > 0 && (
              <div className="p-6 flex flex-col gap-4">
                <CategoryHeading label={categoryHints[activeContext]} hint={categoryNames[activeContext]} />
                <ShortcutList shortcuts={contextShortcuts} t={t} columns={2} />
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function CategoryHeading({ label, hint }: CategoryHeadingProps) {
  return (
    <div className="flex items-center gap-2">
      <h3 className="text-sm font-semibold">{label}</h3>
      <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
        {hint}
      </Badge>
    </div>
  )
}

function ShortcutList({
  shortcuts,
  t,
  columns,
}: ShortcutListProps) {
  return (
    <div className={columns === 2 ? 'grid grid-cols-2 gap-x-8' : 'flex flex-col'}>
      {shortcuts.map((shortcut, idx) => (
        <div
          key={idx}
          className="flex items-start justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-muted/50"
        >
          <div className="flex flex-col min-w-0">
            <span className="text-sm text-muted-foreground leading-snug">
              {t(shortcut.descriptionKey)}
            </span>
            {shortcut.conditionText && (
              <span className="text-xs text-muted-foreground/50 leading-snug">
                {t(('shortcuts.' + shortcut.conditionText) as Parameters<typeof t>[0])}
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0 mt-0.5">
            {shortcut.comingSoon ? (
              <Badge variant="secondary" className="text-xs">
                {t('shortcuts.comingSoon')}
              </Badge>
            ) : (
              splitKeyCombo(shortcut.keyCombo).map((key, ki) => (
                <span key={ki} className="inline-flex items-center">
                  {ki > 0 && <span className="text-muted-foreground text-xs mx-0.5">+</span>}
                  <kbd className="px-2 py-0.5 text-xs font-semibold bg-muted border border-border/70 rounded">
                    {key}
                  </kbd>
                </span>
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Split a keyCombo into individual key tokens.
 * '+' and '-' alone are treated as literal keys, not separators.
 */
function splitKeyCombo(combo: string): string[] {
  if (combo === '+' || combo === '-') return [combo]
  return combo.split('+').filter(Boolean)
}

/** Detect current shortcut context from the pathname. */
function detectContext(pathname: string): ShortcutCategory | undefined {
  if (pathname.includes('/new-sale')) return 'pos'
  if (pathname.includes('/profile')) return 'profile'
  if (/\/stores\/[^/]+\//.test(pathname)) return 'store'
  if (pathname.includes('/dashboard')) return 'dashboard'
  return undefined
}

export { KeyboardShortcutsHelp }
