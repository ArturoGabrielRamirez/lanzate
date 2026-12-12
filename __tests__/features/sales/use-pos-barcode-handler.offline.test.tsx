/**
 * usePosBarcodeHandler with no connection (offline stage 4, spec 4.6)
 *
 * - the server answers: the saved catalog is never read;
 * - the request THROWS (no response): the variant is looked up in the saved catalog of the store, for the person of the
 *   session; found -> to the cart with `cost: 0` and the stock added up (never "sin stock": saved stock is old);
 *   not there -> "not found" and the text goes to the search box;
 * - the request answers WITH an error (`hasError`): "not found", the saved catalog is never read;
 * - no session, an unreadable catalog or a failing read: "not found", nothing breaks.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { makeCatalogProduct } from '@/__tests__/helpers/offline-catalog-fixtures'
import { act, cleanup, render, waitFor } from '@/__tests__/helpers/render-with-intl'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { OfflineCatalogProduct } from '@/features/offline/types/offline-storage.types'
import type { CartItem, PosVariantResult } from '@/features/sales/types'
import messages from '@/messages/es.json'

const STORE_ID = 'store-1'

let barcodeImpl: () => Promise<ServerResponse<PosVariantResult>>
const getVariantByBarcodeAction = mock(() => barcodeImpl())
mock.module('@/features/products/actions/get-variant-by-barcode.action', () => ({ getVariantByBarcodeAction }))

let catalog: OfflineCatalogProduct[] | null = []
let catalogThrows = false
const getOfflineCatalog = mock(async (_storeId: string, _ownerId: string) => {
  if (catalogThrows) throw new Error('idb')
  return catalog
})
mock.module('@/features/offline/data/catalog-memory', () => ({ getOfflineCatalog, invalidateOfflineCatalog: () => {} }))

let ownerId: string | null = 'user-1'
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => ownerId }))

const toasts: { kind: string; message: string; description?: string }[] = []
mock.module('sonner', () => ({
  toast: {
    error: (message: string, options?: { description?: string }) => { toasts.push({ kind: 'error', message, description: options?.description }) },
    success: (message: string) => { toasts.push({ kind: 'success', message }) },
    warning: (message: string) => { toasts.push({ kind: 'warning', message }) },
  },
}))

const text = messages.store.sales.pos

function serverVariant(overrides: Partial<PosVariantResult> = {}): PosVariantResult {
  return {
    variantId: 'v-server',
    productId: 'p-server',
    productName: 'Del servidor',
    sku: 'S',
    price: 100,
    cost: 60,
    totalStock: 5,
    trackInventory: true,
    imageUrl: null,
    variantLabel: null,
    isDigital: false,
    ...overrides,
  }
}

async function renderHandler() {
  const { usePosBarcodeHandler } = await import('@/features/sales/hooks/use-pos-barcode-handler')
  const cart: { items: CartItem[] } = { items: [] }
  const queries: string[] = []
  const setCartItems = (update: CartItem[] | ((prev: CartItem[]) => CartItem[])) => {
    cart.items = typeof update === 'function' ? update(cart.items) : update
  }
  const ref: { handleScan: ((code: string) => void) | null } = { handleScan: null }
  function Probe() {
    ref.handleScan = usePosBarcodeHandler({ storeId: STORE_ID, isCheckoutOpen: false, setCartItems, setQuery: (q) => queries.push(q) }).handleScan
    return null
  }
  render(<Probe />)
  return { ref, cart, queries }
}

beforeEach(() => {
  barcodeImpl = async () => { throw new Error('Failed to fetch') }
  getVariantByBarcodeAction.mockClear()
  getOfflineCatalog.mockClear()
  catalog = [
    makeCatalogProduct('p1', {
      name: 'Camiseta',
      variants: [{ id: 'v1', sku: 'CAM-S', barcode: '7790001', price: 1500, stockByBranch: { a: 0 } }],
    }),
  ]
  catalogThrows = false
  ownerId = 'user-1'
  toasts.length = 0
})

afterEach(cleanup)

describe('usePosBarcodeHandler: with the server answering', () => {
  it('a good answer goes to the cart and the saved catalog is never read', async () => {
    barcodeImpl = async () => ({ hasError: false, message: '', payload: serverVariant() })
    const { ref, cart } = await renderHandler()

    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(cart.items).toHaveLength(1))

    expect(cart.items[0]).toMatchObject({ variantId: 'v-server', cost: 60 })
    expect(getOfflineCatalog).not.toHaveBeenCalled()
  })

  it('an answer WITH an error (hasError) is "not found" and does NOT fall back to the saved catalog, even if the code is saved', async () => {
    barcodeImpl = async () => ({ hasError: true, message: 'errors.not_found', payload: null })
    const { ref, cart, queries } = await renderHandler()

    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(toasts.some((t) => t.kind === 'error')).toBe(true))

    expect(getOfflineCatalog).not.toHaveBeenCalled()
    expect(cart.items).toEqual([])
    expect(toasts[0]).toMatchObject({ kind: 'error', message: text.barcodeNotFound })
    expect(queries).toEqual(['7790001'])
  })

  it('a server variant with no stock is still refused (the server\'s number counts)', async () => {
    barcodeImpl = async () => ({ hasError: false, message: '', payload: serverVariant({ totalStock: 0 }) })
    const { ref, cart } = await renderHandler()

    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(toasts.some((t) => t.message === text.outOfStock)).toBe(true))

    expect(cart.items).toEqual([])
  })
})

describe('usePosBarcodeHandler: the request throws (no response)', () => {
  it('finds the variant in the saved catalog: to the cart with cost 0, even with saved stock 0 (never "sin stock")', async () => {
    const { ref, cart } = await renderHandler()

    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(cart.items).toHaveLength(1))

    expect(getOfflineCatalog).toHaveBeenCalledWith(STORE_ID, 'user-1')
    expect(cart.items[0]).toMatchObject({ variantId: 'v1', productId: 'p1', price: 1500, cost: 0, quantity: 1 })
    expect(toasts.some((t) => t.message === text.outOfStock)).toBe(false)
    expect(toasts.some((t) => t.kind === 'success' && t.message === text.addedToCart)).toBe(true)
  })

  it('scanning the same saved code twice adds one more unit', async () => {
    const { ref, cart } = await renderHandler()

    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(cart.items).toHaveLength(1))
    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(cart.items[0].quantity).toBe(2))
  })

  it('a code that is not in the saved catalog: "not found" and the code goes to the search box', async () => {
    const { ref, cart, queries } = await renderHandler()

    act(() => { ref.handleScan?.('0000000') })
    await waitFor(() => expect(toasts.some((t) => t.kind === 'error')).toBe(true))

    expect(cart.items).toEqual([])
    expect(toasts[0]).toMatchObject({ kind: 'error', message: text.barcodeNotFound })
    expect(queries).toEqual(['0000000'])
  })

  it('nothing saved for the store (no catalog): "not found"', async () => {
    catalog = null
    const { ref, cart } = await renderHandler()

    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(toasts.some((t) => t.kind === 'error')).toBe(true))

    expect(cart.items).toEqual([])
  })

  it('no session (no owner): the saved catalog is not read, "not found"', async () => {
    ownerId = null
    const { ref, cart } = await renderHandler()

    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(toasts.some((t) => t.kind === 'error')).toBe(true))

    expect(getOfflineCatalog).not.toHaveBeenCalled()
    expect(cart.items).toEqual([])
  })

  it('a failing read of the catalog does not break the scan: "not found"', async () => {
    catalogThrows = true
    const { ref, cart } = await renderHandler()

    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(toasts.some((t) => t.kind === 'error')).toBe(true))

    expect(cart.items).toEqual([])
  })

  it('a saved variant that does not track stock is added too', async () => {
    catalog = [makeCatalogProduct('p2', { name: 'Servicio', variants: [{ id: 'v2', barcode: 'SRV-1', trackInventory: false }] })]
    const { ref, cart } = await renderHandler()

    act(() => { ref.handleScan?.('srv-1') })
    await waitFor(() => expect(cart.items).toHaveLength(1))
  })
})
