'use client'

import { usePathname } from '@/i18n/navigation'

import {
  cartShortcuts,
  checkoutShortcuts,
  dashboardShortcuts,
  idleShortcuts,
  orderDetailShortcuts,
  profileBillingShortcuts,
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
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import { usePosUiStore } from '@/features/sales/stores/pos-ui-store'
import type { ShortcutEntry } from '@/features/global/types/keyboard-shortcuts.types'

function ShortcutsHeaderBar() {
  const { hintMode } = useKeyboardShortcutsStore()
  const { hasCartItems, hasSearchResults, isCheckoutOpen, hasActiveSearch } = usePosUiStore()
  const pathname = usePathname()

  if (hintMode === 'disabled') {
    return (
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-muted-foreground/50 select-none whitespace-nowrap">Atajos off</span>
        <ShortcutHint keys={['A']} variant="outline" size="sm" force />
      </div>
    )
  }

  if (hintMode === 'inline') {
    return (
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-muted-foreground/50 select-none whitespace-nowrap">Atajos visibles</span>
        <ShortcutHint keys={['H']} label="Ayuda" variant="outline" size="sm" force />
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
    <div className="flex items-center gap-0 overflow-hidden min-w-0">
      {activeShortcuts.map((shortcut, index) => (
        <span key={index} className="inline-flex items-center shrink-0">
          {index > 0 && (
            <span className="mx-2 text-border/60 text-xs select-none">·</span>
          )}
          <ShortcutHint
            keys={shortcut.keys}
            label={shortcut.label}
            separator={shortcut.separator}
            variant="outline"
            size="sm"
            force
          />
        </span>
      ))}
    </div>
  )
}

// ─── Context resolver ─────────────────────────────────────────────────────────

type PosState = {
  hasCartItems: boolean
  hasSearchResults: boolean
  isCheckoutOpen: boolean
  hasActiveSearch: boolean
}

function resolveShortcuts(pathname: string, pos: PosState): ShortcutEntry[] | null {
  if (pathname.includes('/dashboard')) return dashboardShortcuts

  if (pathname.includes('/new-sale')) {
    if (pos.isCheckoutOpen) return checkoutShortcuts
    if (pos.hasSearchResults) return searchShortcuts
    if (pos.hasActiveSearch) return typingShortcuts
    if (pos.hasCartItems) return cartShortcuts
    return idleShortcuts
  }

  if (pathname.includes('/profile')) {
    const afterProfile = pathname.split('/profile')[1] ?? ''
    const segment = afterProfile.replace(/^\//, '').split('/')[0] ?? ''
    if (segment === 'security') return profileSecurityShortcuts
    if (segment === 'billing') return profileBillingShortcuts
    if (segment === '' || !segment) return profileMainShortcuts
    return profileDefaultShortcuts
  }

  const storeMatch = pathname.match(/\/stores\/([^/]+)(.*)/)
  if (storeMatch) {
    const afterSubdomain = storeMatch[2] ?? ''
    const segment = afterSubdomain.replace(/^\//, '').split('/')[0] ?? ''
    if (segment === 'settings') return storeSettingsShortcuts
    if (['support', 'docs', 'feedback'].includes(segment)) return storeHelpShortcuts
    if (segment === 'products') return storeProductsShortcuts
    if (segment === 'operations') return storeOperationsShortcuts
    if (segment === 'orders') {
      const subsegment = afterSubdomain.replace(/^\//, '').split('/')[1] ?? ''
      return subsegment ? orderDetailShortcuts : storeOrdersShortcuts
    }
    return storeNavShortcuts
  }

  if (/^\/stores\/?$/.test(pathname)) return storesListShortcuts

  return null
}

export { ShortcutsHeaderBar }
