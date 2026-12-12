'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { getOfflineCatalog } from '@/features/offline/data/catalog-memory'
import { findOfflineVariantByBarcode } from '@/features/offline/utils/find-offline-variant-by-barcode'
import { getVariantByBarcodeAction } from '@/features/products/actions/get-variant-by-barcode.action'
import { usePhysicalBarcodeScanner } from '@/features/sales/hooks/use-physical-barcode-scanner'
import type { UsePosBarcodeHandlerParams } from '@/features/sales/types'
import type { PosVariantResult } from '@/features/sales/types/pos.types'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import { isPosVariantOutOfStock } from '@/features/sales/utils/is-pos-variant-out-of-stock'

/** The server's variant; with no response, the one in the catalog saved on the device. An answer with an error is "not found". */
async function resolveVariant(storeId: string, code: string): Promise<PosVariantResult | null> {
  try {
    const result = await getVariantByBarcodeAction(code, storeId)
    return !result.hasError && result.payload ? result.payload : null
  } catch {
    return findSavedVariant(storeId, code)
  }
}

/** The variant with that barcode in the catalog saved on the device, or null (none saved, not there, unreadable). */
async function findSavedVariant(storeId: string, code: string): Promise<PosVariantResult | null> {
  try {
    const ownerId = await getQueueOwnerId()
    if (!ownerId) return null
    const catalog = await getOfflineCatalog(storeId, ownerId)
    return catalog ? findOfflineVariantByBarcode(catalog, code) : null
  } catch {
    return null
  }
}

export function usePosBarcodeHandler({
  storeId,
  isCheckoutOpen,
  isSaleBlocked = false,
  setCartItems,
  setQuery,
}: UsePosBarcodeHandlerParams) {
  const t = useTranslations('store.sales.pos')
  const [isScanning, setIsScanning] = useState(false)
  const scanInputRef = useRef<HTMLInputElement>(null)
  const scanQueueRef = useRef<string[]>([])
  const isProcessingRef = useRef(false)
  // Refs keep async queue current without making handleScan depend on these values
  const storeIdRef = useRef(storeId)
  storeIdRef.current = storeId
  const tRef = useRef(t)
  tRef.current = t
  const setQueryRef = useRef(setQuery)
  setQueryRef.current = setQuery
  const setCartItemsRef = useRef(setCartItems)
  setCartItemsRef.current = setCartItems
  const isSaleBlockedRef = useRef(isSaleBlocked)
  isSaleBlockedRef.current = isSaleBlocked

  // Keep page focus in the hidden scan input so OS-level scanner keystrokes
  // always land in the DOM instead of browser chrome (address bar, toolbar, etc.)
  useEffect(() => {
    const reclaim = () => {
      requestAnimationFrame(() => {
        if (!document.activeElement || document.activeElement === document.body) {
          scanInputRef.current?.focus({ preventScroll: true })
        }
      })
    }
    scanInputRef.current?.focus({ preventScroll: true })
    document.addEventListener('focusout', reclaim)
    window.addEventListener('focus', reclaim)
    return () => {
      document.removeEventListener('focusout', reclaim)
      window.removeEventListener('focus', reclaim)
    }
  }, [])

  // Stable identity: [] deps so the scanner hook never re-registers mid-scan and loses in-flight state
  const handleScan = useCallback((code: string) => {
    // "Obligatorio" without a cash shift: the cart is hidden, so a scan must not
    // fill it behind the cashier's back — warn instead
    if (isSaleBlockedRef.current) {
      toast.warning(tRef.current('scanBlockedByCashShift'), { description: code })
      return
    }
    scanQueueRef.current.push(code)
    if (isProcessingRef.current) return
    ;(async () => {
      isProcessingRef.current = true
      setIsScanning(true)
      try {
        while (scanQueueRef.current.length > 0) {
          const queuedCode = scanQueueRef.current.shift()!
          const sid = storeIdRef.current
          if (!sid) break
          if (isSaleBlockedRef.current) {
            toast.warning(tRef.current('scanBlockedByCashShift'), { description: queuedCode })
            continue
          }
          const variant = await resolveVariant(sid, queuedCode.trim())
          if (!variant) {
            toast.error(tRef.current('barcodeNotFound'), { description: queuedCode })
            setQueryRef.current(queuedCode)
            continue
          }
          // Stock saved on the device is old: it never refuses a sale (the server re-checks on upload)
          if (isPosVariantOutOfStock(variant)) {
            toast.error(tRef.current('outOfStock'), { description: variant.productName })
            setQueryRef.current(queuedCode)
            continue
          }
          setCartItemsRef.current((prev) => {
            const existing = prev.find((item) => item.id === variant.variantId)
            if (existing) {
              return prev.map((item) =>
                item.id === variant.variantId ? { ...item, quantity: item.quantity + 1 } : item
              )
            }
            const displayName = variant.variantLabel
              ? `${variant.productName} · ${variant.variantLabel}`
              : variant.productName
            return [...prev, {
              id: variant.variantId,
              productId: variant.productId,
              variantId: variant.variantId,
              name: displayName,
              price: variant.price,
              cost: variant.cost ?? 0,
              quantity: 1,
              imageUrl: variant.imageUrl ?? undefined,
            }]
          })
          toast.success(tRef.current('addedToCart'), { description: variant.productName })
        }
      } finally {
        isProcessingRef.current = false
        setIsScanning(false)
      }
    })()
  }, [])

  usePhysicalBarcodeScanner(handleScan, !isCheckoutOpen)

  return { isScanning, handleScan, scanInputRef }
}
