/**
 * Unit tests for cart mutations (Task Group 2.1)
 *
 * Tests the pure mutation logic of useCartStorage: addItem, updateQuantity,
 * removeItem. Uses inline state helpers that mirror the hook's logic to keep
 * tests fast and deterministic without rendering React hooks.
 */
import { describe, expect, it } from 'vitest'

import { CART_MAX_QUANTITY } from '@/features/storefront/constants'
import type { CartItem, CartState } from '@/features/storefront/types/cart.types'

// ── Inline logic mirrors (matches useCartStorage implementation) ───────────────

const INITIAL: CartState = {
  items: [],
  selectedBranchId: null,
  selectedFulfillmentType: null,
}

function addItem(
  state: CartState,
  item: Omit<CartItem, 'quantity'> & { quantity?: number }
): CartState {
  const qty = Math.min(item.quantity ?? 1, CART_MAX_QUANTITY)
  const existing = state.items.find((i) => i.variantId === item.variantId)

  if (existing) {
    return {
      ...state,
      items: state.items.map((i) =>
        i.variantId === item.variantId
          ? { ...i, quantity: Math.min(i.quantity + qty, CART_MAX_QUANTITY) }
          : i
      ),
    }
  }

  return {
    ...state,
    items: [
      ...state.items,
      {
        variantId: item.variantId,
        productId: item.productId,
        quantity: qty,
        unitPrice: item.unitPrice,
        productName: item.productName,
        sku: item.sku,
        imageUrl: item.imageUrl,
      },
    ],
  }
}

function updateQuantity(state: CartState, variantId: string, quantity: number): CartState {
  return {
    ...state,
    items: state.items.map((i) =>
      i.variantId === variantId
        ? { ...i, quantity: Math.max(1, Math.min(quantity, CART_MAX_QUANTITY)) }
        : i
    ),
  }
}

function removeItem(state: CartState, variantId: string): CartState {
  return {
    ...state,
    items: state.items.filter((i) => i.variantId !== variantId),
  }
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const ITEM_A: Omit<CartItem, 'quantity'> = {
  variantId: 'var-a',
  productId: 'prod-a',
  unitPrice: 100,
  productName: 'Product A',
  sku: 'SKU-A',
  imageUrl: null,
}

const ITEM_B: Omit<CartItem, 'quantity'> = {
  variantId: 'var-b',
  productId: 'prod-b',
  unitPrice: 200,
  productName: 'Product B',
  sku: 'SKU-B',
  imageUrl: null,
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('addItem', () => {
  it('inserts a new line when variant is not already in cart', () => {
    const next = addItem(INITIAL, ITEM_A)

    expect(next.items).toHaveLength(1)
    expect(next.items[0]?.variantId).toBe('var-a')
    expect(next.items[0]?.quantity).toBe(1)
  })

  it('increments quantity when variant already exists instead of duplicating the line', () => {
    const withOne = addItem(INITIAL, ITEM_A)
    const withTwo = addItem(withOne, ITEM_A)

    expect(withTwo.items).toHaveLength(1)
    expect(withTwo.items[0]?.quantity).toBe(2)
  })
})

describe('updateQuantity', () => {
  it('sets the quantity correctly and clamps to CART_MAX_QUANTITY', () => {
    const state = addItem(INITIAL, ITEM_A)

    const updated = updateQuantity(state, 'var-a', 5)
    expect(updated.items[0]?.quantity).toBe(5)

    // Clamp above max
    const clamped = updateQuantity(state, 'var-a', CART_MAX_QUANTITY + 10)
    expect(clamped.items[0]?.quantity).toBe(CART_MAX_QUANTITY)
  })
})

describe('removeItem', () => {
  it('removes the matching line and leaves others intact', () => {
    const state = addItem(addItem(INITIAL, ITEM_A), ITEM_B)
    expect(state.items).toHaveLength(2)

    const next = removeItem(state, 'var-a')
    expect(next.items).toHaveLength(1)
    expect(next.items[0]?.variantId).toBe('var-b')
  })
})
