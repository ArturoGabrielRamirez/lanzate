'use client'

import { create } from 'zustand'

import type { PosUiStore } from '@/features/sales/types/pos-ui-store.types'

/**
 * POS UI Store — ephemeral (not persisted).
 *
 * Tracks transient UI state so GlobalShortcutsStatusBar can read it
 * without prop drilling. Synced by PosPageContentBody via useEffect.
 * resetPosUi() is called on POS unmount to clear stale state.
 */
export const usePosUiStore = create<PosUiStore>()((set) => ({
  hasCartItems: false,
  hasSearchResults: false,
  isCheckoutOpen: false,
  hasActiveSearch: false,
  isMpQrPaid: false,
  mpPaymentMode: 'qr',
  setHasCartItems: (v) => set({ hasCartItems: v }),
  setHasSearchResults: (v) => set({ hasSearchResults: v }),
  setIsCheckoutOpen: (v) => set({ isCheckoutOpen: v }),
  setHasActiveSearch: (v) => set({ hasActiveSearch: v }),
  setIsMpQrPaid: (v) => set({ isMpQrPaid: v }),
  setMpPaymentMode: (v) => set({ mpPaymentMode: v }),
  resetPosUi: () => set({
    hasCartItems: false,
    hasSearchResults: false,
    isCheckoutOpen: false,
    hasActiveSearch: false,
    isMpQrPaid: false,
    mpPaymentMode: 'qr',
  }),
}))
