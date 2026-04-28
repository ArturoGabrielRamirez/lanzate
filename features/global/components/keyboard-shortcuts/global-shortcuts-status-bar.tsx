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
  const { hintMode } = useKeyboardShortcutsStore()
  const { hasCartItems, hasSearchResults, isCheckoutOpen, hasActiveSearch } = usePosUiStore()
  const pathname = usePathname()

  if (hintMode === 'disabled') {
    return (
      <div className="fixed bottom-4 right-4 z-[300] hidden lg:flex">
        <div className="bg-background/70 border border-border/40 shadow-sm rounded-full px-3 py-1.5 flex items-center gap-2 backdrop-blur-md">
          <span className="text-[11px] text-muted-foreground/60">Atajos off</span>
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
          <span className="text-[11px] text-muted-foreground/60">Atajos visibles</span>
          <span className="border-l border-border/40 pl-2.5">
            <ShortcutHint keys={['H']} label="Ayuda" variant="outline" size="sm" force />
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
        <span className="text-[11px] font-medium text-muted-foreground/60 shrink-0 pr-3 mr-3 border-r border-border/40 uppercase tracking-wide">
          Atajos
        </span>
        {activeShortcuts.map((shortcut, index) => (
          <span key={index} className="inline-flex items-center">
            {index > 0 && (
              <span className="mx-2.5 text-border/60 text-xs select-none">·</span>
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
  // Dashboard
  if (pathname.includes('/dashboard')) return dashboardShortcuts

  // POS — context-aware based on cart / search state
  if (pathname.includes('/new-sale')) {
    if (pos.isCheckoutOpen) return checkoutShortcuts
    if (pos.hasSearchResults) return searchShortcuts
    if (pos.hasActiveSearch) return typingShortcuts
    if (pos.hasCartItems) return cartShortcuts
    return idleShortcuts
  }

  // Profile — detect active tab from the segment after /profile
  if (pathname.includes('/profile')) {
    const afterProfile = pathname.split('/profile')[1] ?? ''
    const segment = afterProfile.replace(/^\//, '').split('/')[0] ?? ''
    if (segment === 'security') return profileSecurityShortcuts
    if (segment === 'billing') return profileBillingShortcuts
    if (segment === '' || !segment) return profileMainShortcuts
    return profileDefaultShortcuts
  }

  // Individual store — detect active tab from segment after /stores/[subdomain]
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

  // Stores list (exact /stores or with trailing slash)
  if (/^\/stores\/?$/.test(pathname)) return storesListShortcuts

  return null
}

export { GlobalShortcutsStatusBar }
