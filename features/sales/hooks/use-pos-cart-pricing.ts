'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { previewPosCartAction } from '@/features/sales/actions/preview-pos-cart.action'
import { POS_PREVIEW_DEBOUNCE_MS } from '@/features/sales/constants/pos-order'
import type {
  PosCartPreview,
  PosCartPricingState,
  UsePosCartPricingInput,
} from '@/features/sales/types/pos-cart-pricing.types'
import { applyPreviewToCart, estimatePosCartTotals } from '@/features/sales/utils/pos-cart-pricing.utils'

/**
 * usePosCartPricing
 *
 * Every number the POS screen shows comes from here: the server cart preview
 * (same pricing service the sale transaction uses), re-requested 300 ms after
 * the cart, branch, fulfillment or checkout mode change. The preview's line
 * prices are copied onto the cart (campaign price, name and id).
 *
 * While a preview is pending — or when it fails (offline) — totals are a local
 * estimate with the same calculator. Stale responses are discarded.
 */
export function usePosCartPricing({
  storeId,
  branchId,
  cartItems,
  setCartItems,
  fulfillmentType,
  checkoutMode,
  taxRate,
  minimumOrderAmount,
}: UsePosCartPricingInput): PosCartPricingState {
  // Prices are not part of the key: applying a preview must not trigger another one
  const key = useMemo(
    () =>
      JSON.stringify([
        storeId,
        branchId,
        fulfillmentType,
        checkoutMode,
        cartItems.map((i) => [i.variantId, i.productId, i.quantity]),
      ]),
    [storeId, branchId, fulfillmentType, checkoutMode, cartItems],
  )

  const [preview, setPreview] = useState<{ key: string; data: PosCartPreview } | null>(null)
  const [failed, setFailed] = useState(false)

  const requestSeq = useRef(0)
  const latest = useRef({ key, cartItems, storeId, branchId, fulfillmentType, checkoutMode })
  useEffect(() => {
    latest.current = { key, cartItems, storeId, branchId, fulfillmentType, checkoutMode }
  })

  const refresh = useCallback(async (): Promise<PosCartPreview | null> => {
    const current = latest.current
    if (!current.storeId || !current.branchId || current.cartItems.length === 0) return null

    const seq = ++requestSeq.current
    const result = await previewPosCartAction({
      storeId: current.storeId,
      branchId: current.branchId,
      items: current.cartItems.map((i) => ({ variantId: i.variantId, productId: i.productId, quantity: i.quantity })),
      fulfillmentType: current.fulfillmentType,
      checkoutMode: current.checkoutMode,
    }).catch(() => null)

    // A newer request was fired meanwhile — this response is stale
    if (seq !== requestSeq.current) return null

    if (!result || result.hasError || !result.payload) {
      setFailed(true)
      return null
    }

    const data = result.payload
    setFailed(false)
    setPreview({ key: current.key, data })
    setCartItems((prev) => applyPreviewToCart(prev, data))
    return data
  }, [setCartItems])

  useEffect(() => {
    if (cartItems.length === 0) {
      setPreview(null)
      return
    }
    const timer = setTimeout(() => {
      void refresh()
    }, POS_PREVIEW_DEBOUNCE_MS)
    return () => clearTimeout(timer)
    // Only the key matters — cartItems price updates must not re-trigger
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, refresh])

  const isStale = !preview || preview.key !== key
  const lastShippingTotal = fulfillmentType === 'DELIVERY' ? (preview?.data.totals.shippingTotal ?? 0) : 0
  const localMinimum = checkoutMode === 'QUOTE' ? null : minimumOrderAmount

  const totals = useMemo(
    () =>
      !isStale && preview
        ? preview.data.totals
        : estimatePosCartTotals({ cartItems, taxRate, lastShippingTotal, minimumOrderAmount: localMinimum }),
    [isStale, preview, cartItems, taxRate, lastShippingTotal, localMinimum],
  )

  return { totals, isStale, isEstimated: isStale && failed, refresh }
}
