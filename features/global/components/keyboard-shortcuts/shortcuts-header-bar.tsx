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
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import { usePosUiStore } from '@/features/sales/stores/pos-ui-store'
import type { ShortcutEntry } from '@/features/global/types/keyboard-shortcuts.types'

// ─── Muted key chip — lower visual weight than KbdChip, blends into header ───

function MutedKey({ label }: { label: string }) {
  return (
    <kbd className="inline-flex items-center justify-center rounded font-mono text-[10px] h-4 px-1 border border-border/30 bg-transparent text-muted-foreground/50 select-none leading-none">
      {label}
    </kbd>
  )
}

function MutedKeyGroup({ keys, separator = '+' }: { keys: string[]; separator?: string }) {
  return (
    <span className="inline-flex items-center">
      {keys.map((key, i) => (
        <span key={i} className="inline-flex items-center">
          {i > 0 && (
            <span className="mx-0.5 text-muted-foreground/30 text-[9px] select-none">{separator}</span>
          )}
          <MutedKey label={key} />
        </span>
      ))}
    </span>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

function ShortcutsHeaderBar() {
  const { hintMode } = useKeyboardShortcutsStore()
  const { hasCartItems, hasSearchResults, isCheckoutOpen, hasActiveSearch } = usePosUiStore()
  const pathname = usePathname()

  if (hintMode === 'disabled') {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-muted-foreground/35 select-none whitespace-nowrap tracking-wide">
          Atajos off
        </span>
        <MutedKeyGroup keys={['A']} />
      </div>
    )
  }

  if (hintMode === 'inline') {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-muted-foreground/35 select-none whitespace-nowrap">
          Atajos visibles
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
                {shortcut.label}
              </span>
            )}
          </span>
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
