'use client'

import dynamic from 'next/dynamic'

/**
 * POS lazy dialogs
 *
 * Dialogs and drawers of the POS screen whose code is not needed to start selling: each
 * `import()` is a literal at module level (what the bundler needs to split a chunk) and the
 * chunk downloads the first time the component renders, or earlier when `preloadPosLazyDialogs`
 * runs (the page calls it once the grid is ready and the browser is idle, so checkout and the
 * offline queue also open without a network). No `ssr: false`: they render nothing
 * until opened, and the screen itself is already client-side.
 *
 * Always-mounted ones (checkout, both drawers, shift panel) are rendered by the page only after
 * their first request and then kept mounted (`useHasOpened`); the conditional ones stay conditional.
 */
const loadPosCheckoutFormDialog = () =>
  import('@/features/sales/components/checkout-form/pos-checkout-form-dialog').then((m) => m.PosCheckoutFormDialog)
const loadOpenCashShiftDialog = () =>
  import('@/features/cash-registers/components/pos/open-cash-shift-dialog').then((m) => m.OpenCashShiftDialog)
const loadCloseCashShiftDialog = () =>
  import('@/features/cash-registers/components/pos/close-cash-shift-dialog').then((m) => m.CloseCashShiftDialog)
const loadCashMovementDialog = () =>
  import('@/features/cash-registers/components/pos/cash-movement-dialog').then((m) => m.CashMovementDialog)
const loadPaySupplierPaymentDialog = () =>
  import('@/features/cash-registers/components/supplier-payments/pay-supplier-payment-dialog').then(
    (m) => m.PaySupplierPaymentDialog
  )
const loadPosLastOrdersDrawer = () =>
  import('@/features/sales/components/pos-last-orders-drawer').then((m) => m.PosLastOrdersDrawer)
const loadPosOfflineQueueDrawer = () =>
  import('@/features/sales/components/pos-offline-queue-drawer').then((m) => m.PosOfflineQueueDrawer)
const loadPosCashShiftPanel = () =>
  import('@/features/cash-registers/components/pos/pos-cash-shift-panel').then((m) => m.PosCashShiftPanel)

export const PosCheckoutFormDialog = dynamic(loadPosCheckoutFormDialog)
export const OpenCashShiftDialog = dynamic(loadOpenCashShiftDialog)
export const CloseCashShiftDialog = dynamic(loadCloseCashShiftDialog)
export const CashMovementDialog = dynamic(loadCashMovementDialog)
export const PaySupplierPaymentDialog = dynamic(loadPaySupplierPaymentDialog)
export const PosLastOrdersDrawer = dynamic(loadPosLastOrdersDrawer)
export const PosOfflineQueueDrawer = dynamic(loadPosOfflineQueueDrawer)
export const PosCashShiftPanel = dynamic(loadPosCashShiftPanel)

let preloaded = false

/**
 * Preload POS Lazy Dialogs
 *
 * Starts the download of every lazy chunk, once per page load. A failed download is swallowed:
 * the dynamic component retries it when it renders.
 */
export function preloadPosLazyDialogs(): void {
  if (preloaded) return
  preloaded = true
  const loaders = [
    loadPosCheckoutFormDialog,
    loadOpenCashShiftDialog,
    loadCloseCashShiftDialog,
    loadCashMovementDialog,
    loadPaySupplierPaymentDialog,
    loadPosLastOrdersDrawer,
    loadPosOfflineQueueDrawer,
    loadPosCashShiftPanel,
  ]
  for (const load of loaders) load().catch(() => {})
}
