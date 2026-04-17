export interface PosUiStore {
  hasCartItems: boolean
  hasSearchResults: boolean
  isCheckoutOpen: boolean
  hasActiveSearch: boolean
  setHasCartItems: (v: boolean) => void
  setHasSearchResults: (v: boolean) => void
  setIsCheckoutOpen: (v: boolean) => void
  setHasActiveSearch: (v: boolean) => void
  resetPosUi: () => void
}
