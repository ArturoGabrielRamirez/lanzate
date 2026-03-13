/**
 * POS Store
 *
 * Minimal store projection used throughout the POS UI.
 * Kept lightweight — only what the POS needs to display and route.
 */
export interface PosStore {
  id: string
  name: string
  subdomain: string
  logoUrl: string | null
}

export interface CartItem {
  id: string
  name: string
  price: number
  quantity: number
  imageUrl?: string
}

export type ConnectionStatus = 'connected' | 'warning' | 'disconnected'

/**
 * Selected Store Context
 *
 * Shape of the SelectedStoreContext used throughout the POS.
 */
export interface SelectedStoreContextType {
  selectedStore: PosStore | null
  setSelectedStore: (store: PosStore) => void
  isLoadingStore: boolean
  setIsLoadingStore: (value: boolean) => void
}
