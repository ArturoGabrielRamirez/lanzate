/**
 * usePosCart with stock saved on the device (offline stage 4, spec 4.6)
 *
 * A variant whose stock comes from the saved catalog (`isStockFromSaved`) is never refused (even at 0), and its line has
 * no stock cap (`availableStock` undefined: you can keep adding units); the server's stock still refuses at 0 and caps
 * the line, as before.
 */

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'

import type { PosVariantResult } from '@/features/sales/types'

import type { ReactNode } from 'react'

function variant(overrides: Partial<PosVariantResult> = {}): PosVariantResult {
  return {
    variantId: 'v1',
    productId: 'p1',
    productName: 'Camiseta',
    sku: 'CAM',
    price: 100,
    cost: 0,
    totalStock: 0,
    trackInventory: true,
    imageUrl: null,
    variantLabel: null,
    isDigital: false,
    ...overrides,
  }
}

async function renderCart() {
  const { usePosCart } = await import('@/features/sales/hooks/use-pos-cart')
  const { NextIntlClientProvider } = await import('next-intl')
  const messages = (await import('@/messages/es.json')).default
  const wrapper = ({ children }: { children: ReactNode }) => (
    <NextIntlClientProvider locale="es" messages={messages} timeZone="America/Argentina/Buenos_Aires">
      {children}
    </NextIntlClientProvider>
  )
  return renderHook(() => usePosCart(), { wrapper })
}

afterEach(cleanup)

describe('usePosCart: saved stock never refuses', () => {
  it('saved stock 0 on a tracked variant is added, and the line has no cap (availableStock undefined)', async () => {
    const { result } = await renderCart()

    act(() => result.current.handleAddToCart(variant({ totalStock: 0, isStockFromSaved: true })))

    expect(result.current.cartItems).toHaveLength(1)
    expect(result.current.cartItems[0].availableStock).toBeUndefined()
    expect(result.current.cartItems[0].quantity).toBe(1)
  })

  it('and more units can be added past the saved number', async () => {
    const { result } = await renderCart()
    act(() => result.current.handleAddToCart(variant({ totalStock: 1, isStockFromSaved: true })))

    for (let i = 0; i < 3; i += 1) {
      act(() => result.current.handleIncrease('v1'))
    }

    expect(result.current.cartItems[0].quantity).toBe(4)
  })

  it('server stock 0 on a tracked variant is still refused', async () => {
    const { result } = await renderCart()

    act(() => result.current.handleAddToCart(variant({ totalStock: 0 })))

    expect(result.current.cartItems).toEqual([])
  })

  it('server stock caps the line (availableStock = stock minus expired) as before', async () => {
    const { result } = await renderCart()

    act(() => result.current.handleAddToCart(variant({ totalStock: 3, expiredStock: 1 })))

    expect(result.current.cartItems[0].availableStock).toBe(2)
  })
})
