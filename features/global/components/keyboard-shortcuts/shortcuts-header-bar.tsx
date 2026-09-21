'use client'

import { useTranslations } from 'next-intl'


import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import { usePosUiStore } from '@/features/sales/stores/pos-ui-store'
import { usePathname } from '@/i18n/navigation'

import { MutedKeyGroup } from './muted-key'
import { resolveShortcuts } from './resolve-shortcuts'

function ShortcutsHeaderBar() {
  const t = useTranslations('shortcuts')
  const { hintMode } = useKeyboardShortcutsStore()
  const { hasCartItems, hasSearchResults, isCheckoutOpen, hasActiveSearch } = usePosUiStore()
  const pathname = usePathname()

  if (hintMode === 'disabled') {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-muted-foreground/35 select-none whitespace-nowrap tracking-wide">
          {t('hintModes.indicatorsOff')}
        </span>
        <MutedKeyGroup keys={['A']} />
      </div>
    )
  }

  if (hintMode === 'inline') {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-muted-foreground/35 select-none whitespace-nowrap">
          {t('hintModes.shortcutsVisible')}
        </span>
        <MutedKeyGroup keys={['H']} />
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
    <div className="flex items-center gap-0">
      {activeShortcuts.map((shortcut, index) => (
        <span key={index} className="inline-flex items-center shrink-0">
          {index > 0 && (
            <span className="mx-2 text-border/35 text-[10px] select-none self-center">·</span>
          )}
          <span className="inline-flex flex-col items-center gap-0.5">
            <MutedKeyGroup keys={shortcut.keys} separator={shortcut.separator ?? '+'} />
            {shortcut.label && (
              <span className="text-[9px] text-muted-foreground/35 select-none leading-none max-w-[5rem] overflow-hidden text-ellipsis whitespace-nowrap">
                {t(shortcut.label as Parameters<typeof t>[0])}
              </span>
            )}
          </span>
        </span>
      ))}
    </div>
  )
}

export { ShortcutsHeaderBar }
