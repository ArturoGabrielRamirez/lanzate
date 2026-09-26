'use client'

import { useHotkeys } from 'react-hotkeys-hook'

import type { UseKeyboardShortcutsConfig } from '@/features/global/types/keyboard-shortcuts.types'

/**
 * useKeyboardShortcuts
 *
 * Registers context-specific keyboard shortcuts for POS, profile, and store pages.
 * Call this hook inside the relevant page/layout client component, passing the
 * appropriate context flags and callbacks.
 *
 * Rules:
 * - comingSoon shortcuts are intentionally NOT registered.
 * - All single-letter shortcuts use enableOnFormTags: false.
 * - Alt+B uses enableOnFormTags: true so it works even from inside form inputs.
 * - The `disabled` flag suppresses shortcuts when a dialog is open (e.g. checkout).
 */
export function useKeyboardShortcuts({
  // Context flags
  isInDashboard = false,
  onSelectStore,

  isInPos = false,
  isInProfile = false,
  isInStore = false,

  // Shared state
  hasCartItems = false,
  hasSearchResults = false,
  activeProfileTab = '1',
  disabled = false,

  // POS callbacks
  onCheckout,
  onScan,
  onVoidCart,
  onFocusSearch,
  onClearSearch,
  onQuantityChange,
  onAddSelectedSearchResult,
  onCartNavUp,
  onCartNavDown,
  onRemoveSelected,
  onSearchNavLeft,
  onSearchNavRight,
  onSearchNavUp,
  onSearchNavDown,
  onExitGridNav,
  hasGridSelection = false,
  onOpenStoreSelector,
  onOpenBranchSelector,
  onToggleFullscreen,

  // Profile callbacks
  onTabChange,
  onEdit,
  onAvatar,
  onBanner,
  onEmail,
  onPassword,

  // Store callbacks
  onSectionChange,
}: UseKeyboardShortcutsConfig = {}) {
  // ============================================================
  // POS — prevent browser quick-find triggered by /
  // ============================================================
  useHotkeys(
    '/',
    (e) => {
      if (disabled || !isInPos) return
      e.preventDefault()
    },
    { enableOnFormTags: false }
  )

  // ============================================================
  // POS — Alt+B: focus product search bar (works even from inside form inputs)
  // ============================================================
  useHotkeys(
    'alt+b',
    (e) => {
      if (disabled || !isInPos) return
      e.preventDefault()
      onFocusSearch?.()
    },
    { enableOnFormTags: true }
  )

  // ============================================================
  // POS — single-letter shortcuts (not fired in form inputs)
  // ============================================================

  // C — checkout/cobrar (requires cart items)
  // enabled:false (not just an early return) so react-hotkeys-hook fully deregisters
  // this handler when the checkout dialog is open, allowing the dialog's own C shortcut
  // (payment amount focus) to fire without being shadowed by this registration.
  useHotkeys(
    'c',
    (e) => {
      if (disabled || !isInPos || !hasCartItems) return
      e.preventDefault()
      onCheckout?.()
    },
    { enableOnFormTags: false, enabled: !disabled && isInPos && !!hasCartItems }
  )

  // S — open camera scanner
  useHotkeys(
    's',
    (e) => {
      if (disabled || !isInPos) return
      e.preventDefault()
      onScan?.()
    },
    { enableOnFormTags: false }
  )

  // X — void/clear cart (requires cart items)
  useHotkeys(
    'x',
    (e) => {
      if (disabled || !isInPos || !hasCartItems) return
      e.preventDefault()
      onVoidCart?.()
    },
    { enableOnFormTags: false }
  )

  // Esc — two-step: exit grid nav (keep query) first, then clear search
  useHotkeys(
    'escape',
    (e) => {
      if (disabled || !isInPos) return
      e.preventDefault()
      if (hasGridSelection) onExitGridNav?.()
      else onClearSearch?.()
    },
    { enableOnFormTags: true }
  )

  // + / = — increase quantity (requires cart items)
  // enableOnFormTags: true so it fires from the hidden scan input;
  // bail early if the actual search input is active to allow normal text editing.
  useHotkeys(
    'plus,equal',
    (e) => {
      if (disabled || !isInPos || !hasCartItems) return
      const searchInput = document.querySelector<HTMLInputElement>('[data-pos-search-container] input')
      if (document.activeElement === searchInput) return
      e.preventDefault()
      onQuantityChange?.('up')
    },
    { enableOnFormTags: true }
  )

  // - — decrease quantity (requires cart items)
  // enableOnFormTags: true so it fires even when the hidden scan input holds focus;
  // bail early if the actual search input is active to allow normal text editing.
  useHotkeys(
    'minus',
    (e) => {
      if (disabled || !isInPos || !hasCartItems) return
      const searchInput = document.querySelector<HTMLInputElement>('[data-pos-search-container] input')
      if (document.activeElement === searchInput) return
      e.preventDefault()
      onQuantityChange?.('down')
    },
    { enableOnFormTags: true }
  )

  // Enter — add selected (or first) search result to cart
  useHotkeys(
    'enter',
    (e) => {
      if (disabled || !isInPos || !hasSearchResults) return
      e.preventDefault()
      onAddSelectedSearchResult?.()
    },
    { enableOnFormTags: true }
  )

  // ArrowUp — grid row up when searching, cart nav up otherwise
  // enableOnFormTags: true so it works from the search input (↑ doesn't move cursor in text inputs)
  useHotkeys(
    'arrowup',
    (e) => {
      if (disabled || !isInPos) return
      e.preventDefault()
      if (hasSearchResults) onSearchNavUp?.()
      else onCartNavUp?.()
    },
    { enableOnFormTags: true }
  )

  // ArrowDown — grid row down when searching, cart nav down otherwise
  useHotkeys(
    'arrowdown',
    (e) => {
      if (disabled || !isInPos) return
      e.preventDefault()
      if (hasSearchResults) onSearchNavDown?.()
      else onCartNavDown?.()
    },
    { enableOnFormTags: true }
  )

  // ArrowLeft — previous search result
  // enableOnFormTags: true so it works from the search input (preventDefault stops cursor movement)
  useHotkeys(
    'arrowleft',
    (e) => {
      if (disabled || !isInPos || !hasSearchResults) return
      e.preventDefault()
      onSearchNavLeft?.()
    },
    { enableOnFormTags: true }
  )

  // ArrowRight — next search result
  useHotkeys(
    'arrowright',
    (e) => {
      if (disabled || !isInPos || !hasSearchResults) return
      e.preventDefault()
      onSearchNavRight?.()
    },
    { enableOnFormTags: true }
  )

  // Delete/Supr — remove selected cart item
  // enableOnFormTags: true so it fires from the hidden scan input;
  // bail early if the actual search input is active (Delete should edit text there).
  useHotkeys(
    'delete',
    (e) => {
      if (disabled || !isInPos || !hasCartItems) return
      const searchInput = document.querySelector<HTMLInputElement>('[data-pos-search-container] input')
      if (document.activeElement === searchInput) return
      e.preventDefault()
      onRemoveSelected?.()
    },
    { enableOnFormTags: true }
  )

  // B — focus search bar for USB barcode scanner input
  useHotkeys(
    'b',
    (e) => {
      if (disabled || !isInPos) return
      e.preventDefault()
      onFocusSearch?.()
    },
    { enableOnFormTags: false }
  )

  // Q — open store selector.
  // enableOnFormTags: true so react-hotkeys-hook fires even when search is focused,
  // but we bail out without preventDefault when the POS search input is the target
  // so the user can still type 'q' in the search bar normally.
  useHotkeys(
    'q',
    (e) => {
      if (disabled || !isInPos) return
      const searchInput = document.querySelector<HTMLInputElement>('[data-pos-search-container] input')
      if (document.activeElement === searchInput) return
      e.preventDefault()
      onOpenStoreSelector?.()
    },
    { enableOnFormTags: true }
  )

  // W — open branch selector. Same search-input exclusion as Q above.
  useHotkeys(
    'w',
    (e) => {
      if (disabled || !isInPos) return
      const searchInput = document.querySelector<HTMLInputElement>('[data-pos-search-container] input')
      if (document.activeElement === searchInput) return
      e.preventDefault()
      onOpenBranchSelector?.()
    },
    { enableOnFormTags: true }
  )

  // F — toggle fullscreen
  useHotkeys(
    'f',
    (e) => {
      if (disabled || !isInPos) return
      e.preventDefault()
      onToggleFullscreen?.()
    },
    { enableOnFormTags: false }
  )

  // NOTE: V, P are comingSoon — intentionally NOT registered.

  // ============================================================
  // Profile — number keys 1-5 for tab navigation
  // ============================================================
  useHotkeys(
    '1',
    (e) => {
      if (!isInProfile) return
      e.preventDefault()
      onTabChange?.(1)
    },
    { enableOnFormTags: false }
  )

  useHotkeys(
    '2',
    (e) => {
      if (!isInProfile) return
      e.preventDefault()
      onTabChange?.(2)
    },
    { enableOnFormTags: false }
  )

  useHotkeys(
    '3',
    (e) => {
      if (!isInProfile) return
      e.preventDefault()
      onTabChange?.(3)
    },
    { enableOnFormTags: false }
  )

  useHotkeys(
    '4',
    (e) => {
      if (!isInProfile) return
      e.preventDefault()
      onTabChange?.(4)
    },
    { enableOnFormTags: false }
  )

  useHotkeys(
    '5',
    (e) => {
      if (!isInProfile) return
      e.preventDefault()
      onTabChange?.(5)
    },
    { enableOnFormTags: false }
  )

  useHotkeys(
    '6',
    (e) => {
      if (!isInProfile) return
      e.preventDefault()
      onTabChange?.(6)
    },
    { enableOnFormTags: false }
  )

  useHotkeys(
    '7',
    (e) => {
      if (!isInProfile) return
      e.preventDefault()
      onTabChange?.(7)
    },
    { enableOnFormTags: false }
  )

  // E — edit profile (any profile section)
  useHotkeys(
    'e',
    (e) => {
      if (!isInProfile) return
      e.preventDefault()
      onEdit?.()
    },
    { enableOnFormTags: false }
  )

  // A — change avatar (tab 1 only)
  useHotkeys(
    'a',
    (e) => {
      if (!isInProfile || activeProfileTab !== '1') return
      e.preventDefault()
      onAvatar?.()
    },
    { enableOnFormTags: false }
  )

  // B — change banner (tab 1 only)
  useHotkeys(
    'b',
    (e) => {
      if (!isInProfile || activeProfileTab !== '1') return
      e.preventDefault()
      onBanner?.()
    },
    { enableOnFormTags: false }
  )

  // O — change email (tab 3: security) — correo ends in O
  useHotkeys(
    'o',
    (e) => {
      if (!isInProfile || activeProfileTab !== '3') return
      e.preventDefault()
      onEmail?.()
    },
    { enableOnFormTags: false }
  )

  // K — change password (tab 3: security) — K for "klave" (key)
  useHotkeys(
    'k',
    (e) => {
      if (!isInProfile || activeProfileTab !== '3') return
      e.preventDefault()
      onPassword?.()
    },
    { enableOnFormTags: false }
  )

  // ============================================================
  // Dashboard & Store — number keys 1-6
  // ============================================================
  useHotkeys(
    '1',
    (e) => {
      e.preventDefault()
      if (isInDashboard) onSelectStore?.(1)
      if (isInStore) onSectionChange?.(1)
    },
    { enableOnFormTags: false }
  )
  useHotkeys(
    '2',
    (e) => {
      e.preventDefault()
      if (isInDashboard) onSelectStore?.(2)
      if (isInStore) onSectionChange?.(2)
    },
    { enableOnFormTags: false }
  )
  useHotkeys(
    '3',
    (e) => {
      e.preventDefault()
      if (isInDashboard) onSelectStore?.(3)
      if (isInStore) onSectionChange?.(3)
    },
    { enableOnFormTags: false }
  )
  useHotkeys(
    '4',
    (e) => {
      e.preventDefault()
      if (isInDashboard) onSelectStore?.(4)
      if (isInStore) onSectionChange?.(4)
    },
    { enableOnFormTags: false }
  )
  useHotkeys(
    '5',
    (e) => {
      e.preventDefault()
      if (isInDashboard) onSelectStore?.(5)
      if (isInStore) onSectionChange?.(5)
    },
    { enableOnFormTags: false }
  )
  useHotkeys(
    '6',
    (e) => {
      e.preventDefault()
      if (isInStore) onSectionChange?.(6)
    },
    { enableOnFormTags: false }
  )
  useHotkeys(
    '7',
    (e) => {
      e.preventDefault()
      if (isInStore) onSectionChange?.(7)
    },
    { enableOnFormTags: false }
  )
}
