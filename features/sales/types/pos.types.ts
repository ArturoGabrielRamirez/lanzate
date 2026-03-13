export interface MockStore {
  id: string
  name: string
  subdomain: string
  logoUrl?: string
}

export interface CartItem {
  id: string
  name: string
  price: number
  quantity: number
  imageUrl?: string
}

export type ConnectionStatus = 'connected' | 'warning' | 'disconnected'
