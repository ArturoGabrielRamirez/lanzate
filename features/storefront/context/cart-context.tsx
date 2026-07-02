'use client'

/**
 * Cart Context
 *
 * Provides cart state and mutations to all client components within the
 * storefront layout. Follows the exact same pattern as storefront-context.tsx.
 *
 * The provider lives in the server-rendered layout.tsx.
 * Client components consume state via `useCart()`.
 *
 * `addItem` automatically opens the cart drawer on each call.
 */

import { createContext, useCallback, useContext, useState } from 'react'

import { useCartStorage } from '@/features/storefront/hooks/use-cart-storage'
import type {
  CartContextProviderProps,
  CartContextValue,
  CartItem,
} from '@/features/storefront/types/cart.types'

const CartContext = createContext<CartContextValue | null>(null)

export function CartContextProvider({ storeId, children }: CartContextProviderProps) {
  const storage = useCartStorage(storeId)
  const [isOpen, setIsOpen] = useState(false)

  const openCart = useCallback(() => setIsOpen(true), [])
  const closeCart = useCallback(() => setIsOpen(false), [])

  // Wrap addItem to open the drawer automatically after adding
  const addItem = useCallback(
    (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => {
      storage.addItem(item)
      openCart()
    },
    [storage, openCart]
  )

  const value: CartContextValue = {
    ...storage,
    addItem,
    isOpen,
    openCart,
    closeCart,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) {
    throw new Error('useCart must be used within CartContextProvider')
  }
  return ctx
}
