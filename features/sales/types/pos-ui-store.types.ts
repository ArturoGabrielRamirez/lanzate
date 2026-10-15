export interface UsePosSZustandSyncParams {
  hasCartItems: boolean
  hasSearchResults: boolean
  hasActiveSearch: boolean
  isCheckoutOpen: boolean
}

export interface PosUiStore {
  hasCartItems: boolean
  hasSearchResults: boolean
  isCheckoutOpen: boolean
  hasActiveSearch: boolean
  isMpQrPaid: boolean
  mpPaymentMode: 'qr' | 'transfer'
  setHasCartItems: (v: boolean) => void
  setHasSearchResults: (v: boolean) => void
  setIsCheckoutOpen: (v: boolean) => void
  setHasActiveSearch: (v: boolean) => void
  setIsMpQrPaid: (v: boolean) => void
  setMpPaymentMode: (v: 'qr' | 'transfer') => void
  resetPosUi: () => void
}
