'use client'

import { useTranslations } from 'next-intl'

import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { Typography } from '@/features/global/components/typography/typography/typography'
import {
  cartShortcuts,
  checkoutShortcuts,
  dashboardShortcuts,
  idleShortcuts,
  profileDefaultShortcuts,
  profileMainShortcuts,
  profileSecurityShortcuts,
  searchShortcuts,
  storeHelpShortcuts,
  storeNavShortcuts,
  storeOperationsShortcuts,
  storeOrdersShortcuts,
  storeProductsShortcuts,
  storeSettingsShortcuts,
  storesListShortcuts,
  typingShortcuts,
} from '@/features/global/constants/keyboard-shortcuts'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { ShortcutEntry } from '@/features/global/types/keyboard-shortcuts.types'
import { usePosUiStore } from '@/features/sales/stores/pos-ui-store'
import { usePathname } from '@/i18n/navigation'

import { resolveShortcuts } from './resolve-shortcuts'

/**
 * GlobalShortcutsStatusBar
 *
 * Zero-prop floating shortcut bar mounted once in the private layout.
 * Detects the current context from the pathname and reads POS state
 * from Zustand — no manual prop passing required per page.
 *
 * Rendering modes (mirrors old ShortcutsStatusBar):
 *   disabled → corner re-enable indicator
 *   inline   → corner "Atajos visibles" + H anchor
 *   bar      → full contextual hint bar, bottom-center
 */
function GlobalShortcutsStatusBar() {
  const t = useTranslations('shortcuts')
  const { hintMode } = useKeyboardShortcutsStore()
  const { hasCartItems, hasSearchResults, isCheckoutOpen, hasActiveSearch } = usePosUiStore()
  const pathname = usePathname()

  if (hintMode === 'disabled') {
    return (
      <div className="fixed bottom-4 right-4 z-[300] hidden lg:flex">
        <div className="bg-background/70 border border-border/40 shadow-sm rounded-full px-3 py-1.5 flex items-center gap-2 backdrop-blur-md">
          <span className="text-[11px] text-muted-foreground/60">{t('hintModes.indicatorsOff')}</span>
          <span className="border-l border-border/40 pl-2">
            <ShortcutHint keys={['A']} variant="outline" size="sm" force />
          </span>
        </div>
      </div>
    )
  }

  if (hintMode === 'inline') {
    return (
      <div className="fixed bottom-4 right-4 z-[300] hidden lg:flex">
        <div className="bg-background/70 border border-border/40 shadow-sm rounded-full px-3 py-1.5 flex items-center gap-2.5 backdrop-blur-md">
          <span className="text-[11px] text-muted-foreground/60">{t('hintModes.shortcutsVisible')}</span>
          <span className="border-l border-border/40 pl-2.5">
            <ShortcutHint keys={['H']} label={t('help.label')} variant="outline" size="sm" force />
          </span>
        </div>
      </div>
    )
  }

  const activeShortcuts = resolveShortcuts(pathname, {
    hasCartItems,
    hasSearchResults,
    isCheckoutOpen,
    hasActiveSearch,
  })

  if (!activeShortcuts) return null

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

export { GlobalShortcutsStatusBar }
