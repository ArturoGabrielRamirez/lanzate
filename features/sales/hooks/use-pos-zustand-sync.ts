'use client'

import { useEffect } from 'react'

import { usePosUiStore } from '@/features/sales/stores/pos-ui-store'

interface UsePosSZustandSyncParams {
  hasCartItems: boolean
  hasSearchResults: boolean
  hasActiveSearch: boolean
  isCheckoutOpen: boolean
}

export function usePosZustandSync({
  hasCartItems,
  hasSearchResults,
  hasActiveSearch,
  isCheckoutOpen,
}: UsePosSZustandSyncParams) {
  const {
    setHasCartItems,
    setHasSearchResults,
    setIsCheckoutOpen,
    setHasActiveSearch,
    resetPosUi,
  } = usePosUiStore()

  useEffect(() => { setHasCartItems(hasCartItems) }, [hasCartItems, setHasCartItems])
  useEffect(() => { setHasSearchResults(hasSearchResults) }, [hasSearchResults, setHasSearchResults])
  useEffect(() => { setIsCheckoutOpen(isCheckoutOpen) }, [isCheckoutOpen, setIsCheckoutOpen])
  useEffect(() => { setHasActiveSearch(hasActiveSearch) }, [hasActiveSearch, setHasActiveSearch])
  useEffect(() => () => { resetPosUi() }, [resetPosUi])
}
