"use client"

import { useTranslations } from 'next-intl'
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { toast } from 'sonner'

import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift'
import { isCashShiftSaleBlocked } from '@/features/cash-registers/utils/is-cash-shift-sale-blocked'
import { ActionButton } from '@/features/global/components/button/action-button'
import { CancelButton } from '@/features/global/components/button/cancel-button'
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog'
import {
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { Item } from '@/features/global/components/item/item'
import { InlineShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { randomUuid } from '@/features/global/utils/random-uuid'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { createPosOrderAction, getLastSaleNumberAction } from '@/features/sales/actions'
import { getPosCheckoutSettingsAction } from '@/features/sales/actions/get-pos-checkout-settings.action'
import { getPosPaymentMethodsAction } from '@/features/sales/actions/get-pos-payment-methods.action'
import { CheckoutConfirmView } from '@/features/sales/components/checkout-form/checkout-confirm-view'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { CheckoutSingleStep } from '@/features/sales/components/checkout-form/steps/checkout-single-step'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { OFFLINE_QUEUE_CHANGED_EVENT } from '@/features/sales/constants/offline-queue'
import { MODES_WITHOUT_PAYMENT } from '@/features/sales/constants/pos'
import { enqueuePendingOrder } from '@/features/sales/data/pending-orders-queue.data'
import { usePickupBranchStock } from '@/features/sales/hooks/use-pickup-branch-stock'
import { usePosBranches } from '@/features/sales/hooks/use-pos-branches'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import { paymentCellFocus } from '@/features/sales/stores/payment-cell-focus'
import { paymentNavActive } from '@/features/sales/stores/payment-nav-active'
import { usePosUiStore } from '@/features/sales/stores/pos-ui-store'
import type { PosCheckoutFormContentProps, PosMethodsStatus } from '@/features/sales/types/checkout-form.types'
import type { ExpiredCartLine } from '@/features/sales/types/order-stock.types'
import { resyncRowsAfterRefresh } from '@/features/sales/utils/calculate-deposit-prefill'
import { decideCheckoutFailure } from '@/features/sales/utils/decide-checkout-failure'
import { getExpiredCartLines } from '@/features/sales/utils/expired-cart-lines'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import { isValidEmail } from '@/features/sales/utils/is-valid-email'
import { mapCheckoutFormToOrderInput } from '@/features/sales/utils/map-checkout-form-to-order-input'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'
import { allocatePaymentSurcharges, buildSurchargeConfigs, surchargeForBase } from '@/features/sales/utils/payment-surcharge'
import { resolveBranchFulfillmentOptions } from '@/features/sales/utils/resolve-branch-fulfillment-options'
import { paymentRowMethod, resolvePaymentMethods } from '@/features/sales/utils/resolve-payment-methods'
import { resolvePosMethodsLoad } from '@/features/sales/utils/resolve-pos-methods-load'
import { resolvePosOrderErrorAction } from '@/features/sales/utils/resolve-pos-order-error'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

export function PosCheckoutFormContent({
  cartItems,
  storeId,
  branchId,
  pricing,
  onSuccess,
  onClearCart,
}: PosCheckoutFormContentProps) {
  const t = useTranslations()
  const {
    isSubmitting,
    setIsSubmitting,
    values,
    setValues,
    closeDialog,
    reset,
  } = usePosCheckoutContext()

  const { selectedStore } = useSelectedStore()
  const { selectedBranch } = useSelectedBranch()
  // The shift the sale goes to (cash registers §4.9); null outside the flag or in "Sin cajas"
  const {
    cashShiftId,
    cashShiftClientReferenceId,
    refresh: refreshCashShift,
    requestOpenDialog: requestOpenCashShiftDialog,
  } = usePosCashShift()
  const [orderNumber, setOrderNumber] = useState<number | null>(null)
  const [showDeliveryError, setShowDeliveryError] = useState(false)
  const [branchPaymentMethods, setBranchPaymentMethods] = useState<BranchPaymentMethodRow[] | null>(null)
  const [checkoutSettings, setCheckoutSettings] = useState<CheckoutSettingsRow | null>(null)
  const [showConfirm, setShowConfirm] = useState(false)
  const [methodsReloadKey, setMethodsReloadKey] = useState(0)
  // State of the payment-methods request (spec 4.6): `error` offers none, `offline` offers all six
  const [methodsStatus, setMethodsStatus] = useState<PosMethodsStatus>('loading')
  // Id of the latest methods request: an older answer arriving late is discarded
  const methodsRequestRef = useRef(0)
  // Expired-lot units the cashier is asked about / already agreed to sell (point 11)
  const [expiredPrompt, setExpiredPrompt] = useState<ExpiredCartLine[] | null>(null)
  const [confirmedExpiredIds, setConfirmedExpiredIds] = useState<string[]>([])
  // One sale = one clientReferenceId: generated when the checkout opens (this
  // component mounts with the dialog) and reused on every confirm attempt, so a
  // retry or a double Enter can never create two orders (server idempotency).
  // Always a UUID, also over HTTP on the local network (randomUuid).
  const [clientReferenceId] = useState(randomUuid)
  // Synchronous guard — isSubmitting state lags one render behind a fast double Enter/click
  const submittingRef = useRef(false)
  const isMpQrPaid = usePosUiStore((s) => s.isMpQrPaid)
  const setIsMpQrPaid = usePosUiStore((s) => s.setIsMpQrPaid)
  const mpPaymentMode = usePosUiStore((s) => s.mpPaymentMode)

  // The payment rows in force, readable after an await (updated in an effect, not in render)
  const paymentsRef = useRef(values.payments)
  useEffect(() => {
    paymentsRef.current = values.payments
  }, [values.payments])

  // Reset QR paid flag when no MERCADOPAGO row is present (method switched away or row removed)
  useEffect(() => {
    const hasMp = values.payments.some((r) => r.method === 'MERCADOPAGO')
    if (!hasMp) setIsMpQrPaid(false)
  }, [values.payments, setIsMpQrPaid])
  const fulfillmentOptions = resolveBranchFulfillmentOptions(
    selectedBranch,
    selectedStore?.defaultFulfillmentType,
    values.fulfillmentType
  )
  // Digital products (sales-digital-delivery-plan.md, fase 6): an all-digital
  // sale has nothing to pick up or ship (the server makes it a digital
  // delivery; it's sent as a counter sale), and any digital line needs the
  // buyer's email for the download link
  const hasDigital = cartItems.some((item) => item.isDigital)
  const allDigital = cartItems.length > 0 && cartItems.every((item) => item.isDigital)
  const digitalEmailOk = !hasDigital || isValidEmail(values.customerEmail)
  const effectiveFulfillmentType = allDigital ? 'PICKUP' : fulfillmentOptions.resolvedFulfillmentType

  // Pickup at another branch (M3): the stock leaves from there, so the checkout
  // checks the cart against that branch's stock instead of the till's
  const branches = usePosBranches(storeId)
  const pickupBranchId = effectiveFulfillmentType === 'PICKUP' && !allDigital ? values.pickupBranchId : ''
  const pickupStock = usePickupBranchStock({ storeId, branchId, pickupBranchId, cartItems })
  const stockCartItems = pickupStock.items
  const pickupBranchName = pickupBranchId && pickupBranchId !== branchId
    ? branches.find((b) => b.id === pickupBranchId)?.name ?? null
    : null

  useEffect(() => {
    if (!storeId) return
    getLastSaleNumberAction(storeId).then((result) => {
      if (!result.hasError && result.payload != null) {
        setOrderNumber(result.payload)
      }
    })
  }, [storeId])

  // Fetch checkout settings + the branch payment methods in parallel (the server
  // decides branch or main branch, like the charge does). One failing request must
  // not lose the other, hence allSettled. After resolving methods, fix any payment
  // rows that use a now-disabled method.
  useEffect(() => {
    if (!branchId || !storeId) return

    const requestId = ++methodsRequestRef.current
    setMethodsStatus('loading')

    Promise.allSettled([
      getPosPaymentMethodsAction({ storeId, branchId }),
      getPosCheckoutSettingsAction(storeId),
    ]).then(([methodsOutcome, settingsOutcome]) => {
      if (requestId !== methodsRequestRef.current) return

      const settings = settingsOutcome.status === 'fulfilled' && !settingsOutcome.value.hasError && settingsOutcome.value.payload
        ? settingsOutcome.value.payload
        : null
      setCheckoutSettings(settings)

      const { status, methods } = resolvePosMethodsLoad(methodsOutcome)
      setBranchPaymentMethods(methods)
      setMethodsStatus(status)

      if (methods !== null) {
        // A row whose method is no longer offered (disabled, deleted custom
        // method) moves to the first one that is. The list only brings the
        // enabled methods, so "not in the list" is what tells it — before it
        // looked for disabled rows that never came (sales-bajo-custom-method-surcharge.md, O2).
        // Rows come from paymentsRef: the default-deposit prefill may have
        // re-proposed them while the answer was on its way.
        const rows = paymentsRef.current
        const offered = resolvePaymentMethods(methods, settings?.fiadoEnabled)
        if (offered.length > 0 && rows.some((row) => !offered.includes(paymentMethodKey(row)))) {
          setValues?.({
            payments: rows.map((row) =>
              offered.includes(paymentMethodKey(row)) ? row : { ...row, ...paymentRowMethod(offered[0], methods) }
            ),
          })
        }
      }
    })
  // values.payments intentionally omitted — we only want to run this when branchId/storeId change
  // (or when the server rejected a payment method and they must be reloaded, or "Reintentar")
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId, storeId, methodsReloadKey])

  const today = new Date().toLocaleDateString('es', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })

  // Every amount comes from the server cart preview (or its local estimate):
  // products after campaigns + tax + shipping — the same number the server charges.
  const orderTotal = pricing.totals.total
  // Payment-method surcharges of the rows (point 14): shown on the confirmation and
  // sent so the server can tell an offline replay whose surcharge changed meanwhile
  const surchargeTotal = useMemo(() => {
    if ((MODES_WITHOUT_PAYMENT as readonly string[]).includes(values.checkoutMode)) return 0
    return allocatePaymentSurcharges({
      base: orderTotal,
      payments: values.payments.map((p) => ({ method: p.method, customKey: p.customKey, amount: parseFloat(p.amount) || 0 })),
      surcharges: buildSurchargeConfigs(branchPaymentMethods ?? []),
    }).surchargeTotal
  }, [orderTotal, values.payments, values.checkoutMode, branchPaymentMethods])

  const modeRequiresPayment = !MODES_WITHOUT_PAYMENT.includes(
    values.checkoutMode as (typeof MODES_WITHOUT_PAYMENT)[number]
  )

  const allocatedTotal = useMemo(
    () =>
      values.payments.reduce((sum, row) => {
        const val = parseFloat(row.amount)
        return sum + (isNaN(val) ? 0 : val)
      }, 0),
    [values.payments]
  )

  // DB default = true → optimistic while loading; the server checks it anyway (M17)
  const payLaterEnabled = checkoutSettings?.payLaterEnabled !== false
  const reservationsEnabled = checkoutSettings?.reservationsEnabled !== false

  // "Pagar después"/"Reservas" turned off while it was the chosen mode (settings
  // arrived after the cashier picked it, or were reloaded after a rejection): back to PAID
  useEffect(() => {
    if (!payLaterEnabled && values.checkoutMode === 'UNPAID') setValues({ checkoutMode: 'PAID' })
  }, [payLaterEnabled, values.checkoutMode, setValues])
  useEffect(() => {
    if (!reservationsEnabled && values.checkoutMode === 'RESERVED') setValues({ checkoutMode: 'PAID' })
  }, [reservationsEnabled, values.checkoutMode, setValues])

  const isBalanced = Math.abs(allocatedTotal - orderTotal) < 0.01
  const isOver = allocatedTotal > orderTotal + 0.01
  // Without "pagar después", a reservation needs a seña (M17)
  const needsDeposit = !payLaterEnabled && values.checkoutMode === 'RESERVED' && allocatedTotal <= 0
  const isPaymentValid =
    !modeRequiresPayment ||
    (['RESERVED', 'PREORDER'].includes(values.checkoutMode) && !needsDeposit) ||
    (values.payments.length > 0 && (isBalanced || isOver))

  const isDelivery = effectiveFulfillmentType === 'DELIVERY'
  const addr = values.deliveryAddress
  const isDeliveryValid = !isDelivery || (!!addr.street.trim() && !!addr.city.trim() && !!addr.country.trim())

  const hasNoPaymentMethods = branchPaymentMethods !== null && branchPaymentMethods.length === 0
  const hasNoFulfillmentSupport = !allDigital && fulfillmentOptions.isBlocked
  const hasOutOfStockItems = stockCartItems.some((i) => i.outOfStock === true) || pickupStock.shortLines.length > 0
  const modeTakesStock = ['PAID', 'RESERVED'].includes(values.checkoutMode)
  const stockBlocksSubmit = modeTakesStock && (hasOutOfStockItems || pickupStock.isPending)
  const belowMinimum = pricing.totals.belowMinimum
  // Wait for the server preview of the current cart before confirming — unless it
  // failed (offline), then the local estimate is used and the server compares later.
  const isPricingPending = pricing.isStale && !pricing.isEstimated
  const isNotesRequired = selectedStore?.notesRequirement === 'REQUIRED'
  const isNotesFilled = values.notes.trim().length > 0
  const isCustomerRequired = selectedStore?.customerRequirement === 'REQUIRED'
  const hasCustomerData = !!(values.customerName || values.customerPhone || values.customerEmail)
  const hasMercadoPago = modeRequiresPayment && values.payments.some((r) => r.method === 'MERCADOPAGO')
  // The dynamic QR only exists with the store's MP connection; without it the
  // cashier charges with the manual data and confirms by hand (M21)
  const waitsForMpQr = hasMercadoPago && selectedStore?.isMpConnected !== false && !isMpQrPaid && mpPaymentMode !== 'transfer'
  const canSubmit = isPaymentValid && isDeliveryValid && !isSubmitting
    && !isPricingPending
    && !(modeRequiresPayment && hasNoPaymentMethods)
    // The server answered the methods request with an error: nothing to charge with.
    // `loading` does not block (the server validates when charging; blocking would stall queued sales).
    && !(modeRequiresPayment && methodsStatus === 'error')
    && !stockBlocksSubmit
    && !hasNoFulfillmentSupport
    && !belowMinimum
    && (!isNotesRequired || isNotesFilled)
    && (!isCustomerRequired || hasCustomerData)
    && !waitsForMpQr
    && digitalEmailOk

  const handleComplete = useCallback(async (justConfirmedIds?: string[]) => {
    if (submittingRef.current) return
    if (!isDeliveryValid) {
      setShowDeliveryError(true)
      return
    }

    // Selling units from expired lots needs the cashier's OK (point 11) — only a
    // paid sale takes stock now; the server asks again if the cart was stale.
    const confirmedIds = [...confirmedExpiredIds, ...(Array.isArray(justConfirmedIds) ? justConfirmedIds : [])]
    const unconfirmed = values.checkoutMode === 'PAID'
      ? getExpiredCartLines(stockCartItems).filter((line) => !confirmedIds.includes(line.variantId))
      : []
    if (unconfirmed.length > 0) {
      setExpiredPrompt(unconfirmed)
      return
    }

    const getOrCreatePosDeviceId = (): string => {
      const key = 'lanzate.pos.deviceId'
      const existing = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null
      if (existing) return existing
      const created = randomUuid()
      window.localStorage.setItem(key, created)
      return created
    }

    const posDeviceId = getOrCreatePosDeviceId()
    const resolvedFormState = {
      ...values,
      fulfillmentType: effectiveFulfillmentType,
      pickupBranchId,
      deliveryAddress: effectiveFulfillmentType === 'DELIVERY'
        ? values.deliveryAddress
        : { street: '', city: '', state: '', zipCode: '', country: '', notes: '' },
    }

    const orderData = mapCheckoutFormToOrderInput({
      formState: resolvedFormState,
      cartItems,
      storeId,
      branchId,
      clientReferenceId,
      posDeviceId,
      // What the cashier saw — the server compares it and rejects if prices changed
      expectedTotal: orderTotal,
    })
    if (confirmedIds.length > 0) orderData.confirmExpiredVariantIds = confirmedIds
    orderData.expectedSurchargeTotal = surchargeTotal
    // Always an id or null, never absent (an absent id is not compared, stage 7):
    // set before queueSale so an offline sale keeps the shift it was made under
    orderData.cashShiftId = cashShiftId
    // Cash registers stage 19: a shift that exists only on this device travels
    // as its reference (the server translates it when the sale is uploaded)
    if (cashShiftClientReferenceId) orderData.cashShiftClientReferenceId = cashShiftClientReferenceId

    /**
     * Saves the sale (already charged at the counter) on this device so the queue
     * uploads it later. Waits for the write: if it fails, the checkout stays open
     * and the cashier is told — never a false "queued".
     */
    const queueSale = async (messageKey: string): Promise<boolean> => {
      try {
        await enqueuePendingOrder({
          id: clientReferenceId,
          orderData,
          userId: (await getQueueOwnerId()) ?? 'unknown',
          storeId,
          metadata: {
            timestamp: new Date().toISOString(),
            retryCount: 0,
            status: 'pending',
            error: null,
            lastAttemptAt: null,
            nextRetryAt: null,
          },
        })
      } catch {
        toast.error(t('store.sales.offline.queueWriteFailed'))
        return false
      }
      toast.success(t(messageKey))
      window.dispatchEvent(new Event(OFFLINE_QUEUE_CHANGED_EVENT))
      onSuccess()
      closeDialog()
      reset()
      return true
    }

    submittingRef.current = true
    setIsSubmitting(true)

    // Without connection, or (cash registers stage 19) with a shift that exists
    // only on this device: the sale goes through the queue, after its shift's opening
    if ((typeof navigator !== 'undefined' && !navigator.onLine) || cashShiftClientReferenceId) {
      try {
        await queueSale('store.sales.pos.checkoutQueued')
      } finally {
        submittingRef.current = false
        setIsSubmitting(false)
      }
      return
    }

    startTransition(async () => {
      try {
        const result = await createPosOrderAction(orderData)

        if (result.hasError && result.message === ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED) {
          // A lot expired since the cart was built: ask now, same popup
          const expiredValues = result.messageValues ?? {}
          setExpiredPrompt([{
            variantId: String(expiredValues.variantId ?? ''),
            name: String(expiredValues.product ?? ''),
            count: Number(expiredValues.count ?? 0),
          }])
          return
        }

        if (result.hasError) {
          const msg = translateMessageKey(
            result.message,
            t,
            t('global.errors.unexpected'),
            result.messageValues
          )
          toast.error(msg)
          setShowConfirm(false)

          const errorAction = resolvePosOrderErrorAction(result.message)
          if (errorAction.refreshPricing) {
            // Promo ended / prices changed: re-price the cart from the server and
            // move a single payment row that still holds the old total.
            const fresh = await pricing.refresh()
            if (fresh) {
              // The single row held the old total plus its method's surcharge. Use the rows
              // in force now (not the ones captured at confirm): the default-deposit prefill
              // may have re-proposed the deposit meanwhile and must not be overwritten.
              const surcharges = buildSurchargeConfigs(branchPaymentMethods ?? [])
              setValues({
                payments: resyncRowsAfterRefresh(
                  paymentsRef.current,
                  orderTotal + surchargeTotal,
                  fresh.totals.total,
                  (row, base) => surchargeForBase(base, surcharges[paymentMethodKey(row)]),
                ),
              })
            }
          }
          if (errorAction.reloadPaymentMethods) setMethodsReloadKey((k) => k + 1)
          // The shift changed or is at another branch: reload it (the branch
          // selector pins the shift's branch); the toast above says why.
          // "Obligatorio" without a shift: leave the checkout (its values stay)
          // and open the register (reloaded too: the screen may still show a
          // shift a supervisor closed meanwhile). A changed shift that leaves
          // the POS without one takes that same path (§8: reload and ask to open).
          // If the reload shows a shift already open (another tab), the
          // checkout stays as it is and the next try carries that shift; if
          // the reload failed, the register is asked for anyway.
          if (errorAction.openCashShift) {
            const freshShift = await refreshCashShift()
            if (!freshShift || isCashShiftSaleBlocked(freshShift)) {
              closeDialog()
              requestOpenCashShiftDialog(freshShift)
            }
          } else if (errorAction.reloadCashShift) {
            const freshShift = await refreshCashShift()
            if (isCashShiftSaleBlocked(freshShift)) {
              closeDialog()
              requestOpenCashShiftDialog(freshShift)
            }
          }
          return
        }

        onSuccess(result.payload ?? undefined)
        closeDialog()
        reset()
        setIsMpQrPaid(false)
      } catch {
        // No server response although the browser looks online (server unreachable,
        // connection dropped mid-request): the sale was charged — queue it.
        if (decideCheckoutFailure({ kind: 'no-response' }) === 'enqueue') {
          await queueSale('store.sales.offline.queuedNoServer')
        }
      } finally {
        submittingRef.current = false
        setIsSubmitting(false)
      }
    })
  }, [
    values, cartItems, stockCartItems, storeId, branchId, clientReferenceId, orderTotal, surchargeTotal, branchPaymentMethods, pricing, confirmedExpiredIds,
    isDeliveryValid, setIsSubmitting, setValues, closeDialog, reset, onSuccess, t, effectiveFulfillmentType, pickupBranchId,
    cashShiftId, cashShiftClientReferenceId, refreshCashShift, requestOpenCashShiftDialog,
  ])

  // Enter — open confirm view, but not when an interactive element or dropdown has focus.
  // Block if any dropdown (DropDrawer or Radix Select) is open or focused.
  // PREORDER deliberately excluded — see ALL_CHECKOUT_MODES in constants/checkout-form.ts
  const CHECKOUT_MODES_ORDER = ['PAID', 'UNPAID', 'RESERVED'] as const
  const isAnyDropdownOpen = () =>
    !!document.querySelector('[data-slot="drop-drawer-content"], [data-slot="select-content"], [data-slot="popover-content"]')
  useHotkeys(
    'enter',
    (e) => {
      const target = e.target as HTMLElement
      // Block Enter from any form input or interactive element
      if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'].includes(target.tagName)) return
      // Block if Enter originated inside any dropdown (DropDrawer or Radix Select)
      if (target.closest('[data-slot="drop-drawer-content"], [data-slot="select-content"]')) return
      // Block if any dropdown is still mounted (handles timing edge case on close)
      if (isAnyDropdownOpen()) return
      // Block if payment row cell has focus
      if (paymentCellFocus.get()) return
      if (canSubmit && !showConfirm) setShowConfirm(true)
    },
    { enableOnFormTags: true },
    [canSubmit, showConfirm]
  )

  // 1-3 — switch checkout mode. 2 (UNPAID) needs payLaterEnabled, 3 (RESERVED) needs reservationsEnabled.
  useHotkeys('1', (e) => { e.preventDefault(); if (!showConfirm) setValues({ checkoutMode: CHECKOUT_MODES_ORDER[0] }) }, { enableOnFormTags: false }, [showConfirm])
  useHotkeys('2', (e) => { e.preventDefault(); if (!showConfirm && payLaterEnabled) setValues({ checkoutMode: CHECKOUT_MODES_ORDER[1] }) }, { enableOnFormTags: false }, [showConfirm, payLaterEnabled])
  useHotkeys('3', (e) => { e.preventDefault(); if (!showConfirm && reservationsEnabled) setValues({ checkoutMode: CHECKOUT_MODES_ORDER[2] }) }, { enableOnFormTags: false }, [showConfirm, reservationsEnabled])

  return (
    <DialogContent
      size="lg"
      // No padding of its own: the body uses p-3 / md:px-6, and the footers line up through the gutter vars
      scroll="own"
      className="p-0 gap-0 [--dialog-bleed:0px] [--dialog-gutter:0.75rem] md:[--dialog-gutter:1.5rem]"
      onOpenAutoFocus={(e) => {
        // Suppress Radix's default focus; CheckoutSingleStep handles auto-focus on mount.
        e.preventDefault()
      }}
      onEscapeKeyDown={(e) => {
        // When the confirm view is showing, Esc goes back to the form instead of closing
        if (showConfirm) {
          e.preventDefault()
          setShowConfirm(false)
          return
        }
        // Block dialog close when the payment row navigator is active (Level 1 or Level 2).
        // The navigator handles its own Esc: Level 1 deactivates navigator, Level 2 resets amount.
        if (paymentNavActive.get() || paymentCellFocus.get()) {
          e.preventDefault()
        }
      }}
    >
      {showConfirm ? (
        <CheckoutConfirmView
          orderTotal={orderTotal}
          surchargeTotal={surchargeTotal}
          cartItems={cartItems}
          pickupBranchName={pickupBranchName}
          isSubmitting={isSubmitting}
          onConfirm={handleComplete}
          onBack={() => setShowConfirm(false)}
        />
      ) : (
        <>
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
            <DialogTitle>{selectedStore?.name ?? '—'}</DialogTitle>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 justify-center lg:justify-start">
              <Text size="xs">{t('store.sales.pos.noAddress')}</Text>
              <Text size="xs">·</Text>
              <Text size="xs">{today}</Text>
              <Text size="xs">·</Text>
              <Text size="xs">
                {orderNumber != null ? `#${String(orderNumber).padStart(4, '0')}` : '—'}
              </Text>
            </div>
          </DialogHeader>

          {/* Body */}
          <CheckoutSingleStep
            orderTotal={orderTotal}
            storeId={storeId}
            branches={branches}
            branchId={branchId}
            showDeliveryError={showDeliveryError}
            hasDigital={hasDigital}
            allDigital={allDigital}
            branchPaymentMethods={branchPaymentMethods}
            checkoutSettings={checkoutSettings}
            methodsStatus={methodsStatus}
            onRetryMethods={() => setMethodsReloadKey((k) => k + 1)}
            selectedStore={selectedStore ?? undefined}
            mpFeeRate={selectedStore?.mpFeeRate}
            onClearCart={onClearCart}
            onMpQrPaid={(mpPaymentId, mpPreferenceId) => {
              setIsMpQrPaid(true)
              if (mpPaymentId) {
                setValues({
                  payments: values.payments.map((p) =>
                    p.method === 'MERCADOPAGO' ? { ...p, mpPaymentId, mpPreferenceId } : p
                  ),
                })
              }
            }}
          />

          {/* Notices that block or warn about the charge: above the footer, so the footer is only buttons */}
          {((modeTakesStock && pickupBranchName && pickupStock.shortLines.length > 0) || belowMinimum || needsDeposit || (isNotesRequired && !isNotesFilled)) && (
            <div className="flex flex-col gap-2 px-3 pt-3 md:px-6">
            {modeTakesStock && pickupBranchName && pickupStock.shortLines.length > 0 && (
              <Text size="caption" tone="destructive" align="center" className="w-full">
                {t('store.sales.pos.checkout.pickupBranchShort', {
                  branch: pickupBranchName,
                  products: pickupStock.shortLines
                    .map((line) => t('store.sales.pos.checkout.pickupBranchShortLine', { product: line.name, count: line.available }))
                    .join(', '),
                })}
              </Text>
            )}
            {belowMinimum && (
              <Text size="caption" tone="warning" align="center" className="w-full">
                {t('store.sales.pos.minimumOrderWarning', { amount: formatCurrency(checkoutSettings!.minimumOrderAmount!) })}
              </Text>
            )}
            {needsDeposit && (
              <Text size="caption" tone="warning" align="center" className="w-full">
                {t('store.sales.pos.checkout.depositRequired')}
              </Text>
            )}
            {isNotesRequired && !isNotesFilled && (
              <Item
                size="sm"
                variant="ghost"
                className="py-1 px-1.5 text-destructive"
                hover="none"
                padding="sm"
                rounded="md"
                label={t('store.sales.pos.checkout.order.notesRequired')}
              />
            )}
            </div>
          )}

          {/* Footer */}
          <DialogFooter>
            <CancelButton
              size="lg"
              onClick={closeDialog}
              label={t('global.stepNavigation.cancel') || 'Cancelar'}
              endIcon={<InlineShortcut keys={['Esc']} />}
              data-footer-align="start"
            />
            <ActionButton action="next" size="lg" onClick={() => setShowConfirm(true)} disabled={!canSubmit}>
              {waitsForMpQr
                ? t('store.sales.pos.checkout.waitingMpQr')
                : t('store.sales.pos.checkout.confirm')}
              <InlineShortcut keys={['↵']} />
            </ActionButton>
          </DialogFooter>
        </>
      )}

      {/* Units from expired lots: the cashier decides (point 11) */}
      <ConfirmDialog
        open={expiredPrompt !== null}
        onOpenChange={(open) => { if (!open) setExpiredPrompt(null) }}
        title={t('store.sales.pos.expiredConfirm.title')}
        description={(expiredPrompt ?? [])
          .map((line) => t('store.sales.pos.expiredConfirm.line', { product: line.name, count: line.count }))
          .join(' ') + ' ' + t('store.sales.pos.expiredConfirm.question')}
        confirmLabel={t('store.sales.pos.expiredConfirm.confirm')}
        onConfirm={() => {
          const ids = (expiredPrompt ?? []).map((line) => line.variantId)
          setConfirmedExpiredIds((prev) => [...prev, ...ids])
          setExpiredPrompt(null)
          void handleComplete(ids)
        }}
      />
    </DialogContent>
  )
}
