'use client'

/**
 * useCartStorage
 *
 * Manages cart state backed by localStorage under the key
 * `${CART_STORAGE_KEY_PREFIX}${storeId}`.
 *
 * Each mutation updates both React state and localStorage synchronously.
 * SSR-safe: only reads/writes localStorage when `typeof window !== 'undefined'`.
 */

import { useState, useCallback, useEffect } from 'react'

import { CART_MAX_QUANTITY, CART_STORAGE_KEY_PREFIX } from '@/features/storefront/constants'
import type { CartItem, CartMutations, CartPriceSync, CartState } from '@/features/storefront/types/cart.types'

const INITIAL_CART_STATE: CartState = {
  items: [],
  selectedBranchId: null,
  selectedFulfillmentType: null,
}

function readFromStorage(key: string): CartState {
  if (typeof window === 'undefined') return INITIAL_CART_STATE
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return INITIAL_CART_STATE
    const parsed = JSON.parse(raw) as CartState
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      selectedBranchId: parsed.selectedBranchId ?? null,
      selectedFulfillmentType: parsed.selectedFulfillmentType ?? null,
    }
  } catch {
    return INITIAL_CART_STATE
  }
}

function writeToStorage(key: string, state: CartState): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(state))
  } catch {
    // Storage quota exceeded or unavailable — fail silently
  }
}

export function useCartStorage(storeId: string): CartState & CartMutations {
  const storageKey = `${CART_STORAGE_KEY_PREFIX}${storeId}`

  const [cartState, setCartState] = useState<CartState>(INITIAL_CART_STATE)

  // Hydrate from localStorage on mount (SSR guard is inside readFromStorage)
  useEffect(() => {
    setCartState(readFromStorage(storageKey))
  }, [storageKey])

  const updateState = useCallback(
    (updater: (prev: CartState) => CartState) => {
      setCartState((prev) => {
        const next = updater(prev)
        writeToStorage(storageKey, next)
        return next
      })
    },
    [storageKey]
  )

  const addItem = useCallback(
    (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => {
      updateState((prev) => {
        const qty = Math.min(item.quantity ?? 1, CART_MAX_QUANTITY)
        const existing = prev.items.find((i) => i.variantId === item.variantId)

        if (existing) {
          return {
            ...prev,
            items: prev.items.map((i) =>
              i.variantId === item.variantId
                ? { ...i, quantity: Math.min(i.quantity + qty, CART_MAX_QUANTITY) }
                : i
            ),
          }
        }

        return {
          ...prev,
          items: [
            ...prev.items,
            {
              variantId: item.variantId,
              productId: item.productId,
              quantity: qty,
              unitPrice: item.unitPrice,
              listPrice: item.listPrice,
              productName: item.productName,
              sku: item.sku,
              imageUrl: item.imageUrl,
            },
          ],
        }
      })
    },
    [updateState]
  )

  const removeItem = useCallback(
    (variantId: string) => {
      updateState((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.variantId !== variantId),
      }))
    },
    [updateState]
  )

  const updateQuantity = useCallback(
    (variantId: string, quantity: number) => {
      updateState((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.variantId === variantId
            ? { ...i, quantity: Math.max(1, Math.min(quantity, CART_MAX_QUANTITY)) }
            : i
        ),
      }))
    },
    [updateState]
  )

  const clearCart = useCallback(() => {
    // Write to localStorage synchronously before scheduling the React state update,
    // so that a router.push() that immediately follows reads the cleared state on the next page.
    writeToStorage(storageKey, INITIAL_CART_STATE)
    setCartState(INITIAL_CART_STATE)
  }, [storageKey])

  const setBranch = useCallback(
    (branchId: string | null) => {
      updateState((prev) => ({ ...prev, selectedBranchId: branchId }))
    },
    [updateState]
  )

  const setFulfillmentType = useCallback(
    (type: 'PICKUP' | 'DELIVERY' | null) => {
      updateState((prev) => ({ ...prev, selectedFulfillmentType: type }))
    },
    [updateState]
  )

  const syncItemPrices = useCallback(
    (updates: CartPriceSync[]) => {
      if (updates.length === 0) return
      const updatesByVariant = new Map(updates.map((u) => [u.variantId, u]))

      updateState((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          const update = updatesByVariant.get(item.variantId)
          if (!update) return item
          return {
            ...item,
            unitPrice: update.unitPrice,
            listPrice: update.listPrice,
            eventName: update.eventName,
            saleEventIds: update.saleEventIds,
          }
        }),
      }))
    },
    [updateState]
  )

  return {
    ...cartState,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    setBranch,
    setFulfillmentType,
    syncItemPrices,
  }
}
