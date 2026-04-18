"use client"

import { CheckCircle2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { startTransition, useCallback, useEffect, useMemo, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { toast } from 'sonner'

import { Button } from '@/features/global/components/button/button'
import {
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { Text } from '@/features/global/components/typography/text/text'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { createPosOrderAction, getLastSaleNumberAction } from '@/features/sales/actions'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { CheckoutSingleStep } from '@/features/sales/components/checkout-form/steps/checkout-single-step'
import { enqueuePendingOrder } from '@/features/sales/data/pending-orders-queue.data'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosCheckoutFormContentProps } from '@/features/sales/types/checkout-form.types'
import { mapCheckoutFormToOrderInput } from '@/features/sales/utils/map-checkout-form-to-order-input'
import { getBranchPaymentMethodsAction } from '@/features/stores/actions/get-branch-payment-methods.action'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

const MODES_WITHOUT_PAYMENT = ['UNPAID', 'QUOTE'] as const

export function PosCheckoutFormContent({
  cartItems,
  storeId,
  branchId,
  onSuccess,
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
  const [orderNumber, setOrderNumber] = useState<number | null>(null)
  const [showDeliveryError, setShowDeliveryError] = useState(false)
  const [branchPaymentMethods, setBranchPaymentMethods] = useState<BranchPaymentMethodRow[] | null>(null)

  useEffect(() => {
    if (!storeId) return
    getLastSaleNumberAction(storeId).then((result) => {
      if (!result.hasError && result.payload != null) {
        setOrderNumber(result.payload)
      }
    })
  }, [storeId])

  // Fetch enabled payment methods for the current branch.
  // An empty result means the branch is unconfigured — the checkout step
  // will fall back to showing all six OrderPaymentMethod values.
  // After fetching, fix any payment rows that use a now-disabled method.
  useEffect(() => {
    if (!branchId || !storeId) return
    getBranchPaymentMethodsAction(branchId, storeId).then((result) => {
      if (!result.hasError && result.payload) {
        const methods = result.payload
        setBranchPaymentMethods(methods)

        if (methods.length > 0) {
          const enabledSet = new Set(methods.filter((m) => m.isEnabled).map((m) => m.method))
          const firstEnabled = methods.find((m) => m.isEnabled)?.method ?? 'CASH'
          // Fix rows with disabled methods (race condition guard)
          setValues?.({
            payments: values.payments.map((row) =>
              enabledSet.has(row.method) ? row : { ...row, method: firstEnabled }
            ),
          })
        }
      }
    })
  // values.payments intentionally omitted — we only want to run this when branchId/storeId change
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId, storeId])

  const today = new Date().toLocaleDateString('es', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems]
  )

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

  const isBalanced = Math.abs(allocatedTotal - cartTotal) < 0.01
  const isPaymentValid =
    !modeRequiresPayment ||
    ['RESERVED', 'PREORDER'].includes(values.checkoutMode) ||
    (values.payments.length > 0 && isBalanced)

  const isDelivery = values.fulfillmentType === 'DELIVERY'
  const addr = values.deliveryAddress
  const isDeliveryValid = !isDelivery || (!!addr.street.trim() && !!addr.city.trim() && !!addr.country.trim())

  const hasNoPaymentMethods = branchPaymentMethods !== null && branchPaymentMethods.length === 0
  const hasOutOfStockItems = cartItems.some((i) => i.outOfStock === true)
  const stockBlocksSubmit = hasOutOfStockItems && ['PAID', 'RESERVED'].includes(values.checkoutMode)
  const canSubmit = isPaymentValid && isDeliveryValid && !isSubmitting
    && !(modeRequiresPayment && hasNoPaymentMethods)
    && !stockBlocksSubmit

  const handleComplete = useCallback(async () => {
    if (!isDeliveryValid) {
      setShowDeliveryError(true)
      return
    }

    const getOrCreatePosDeviceId = (): string => {
      const key = 'lanzate.pos.deviceId'
      const existing = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null
      if (existing) return existing
      const created =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`
      window.localStorage.setItem(key, created)
      return created
    }

    const clientReferenceId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`

    const posDeviceId = getOrCreatePosDeviceId()

    const orderData = mapCheckoutFormToOrderInput({
      formState: values,
      cartItems,
      storeId,
      branchId,
      clientReferenceId,
      posDeviceId,
    })

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueuePendingOrder({
        id: clientReferenceId,
        orderData,
        userId: 'unknown',
        metadata: {
          timestamp: new Date().toISOString(),
          retryCount: 0,
          status: 'pending',
          error: null,
          lastAttemptAt: null,
          nextRetryAt: null,
        },
      }).catch(() => { })

      toast.success(t('store.sales.pos.checkoutQueued'))
      onSuccess()
      closeDialog()
      reset()
      return
    }

    setIsSubmitting(true)

    startTransition(async () => {
      try {
        const result = await createPosOrderAction(orderData)

        if (result.hasError) {
          const msg = translateMessageKey(
            result.message,
            t,
            t('global.errors.unexpected'),
            result.messageValues
          )
          toast.error(msg)
          return
        }

        toast.success(t('store.sales.pos.checkoutSuccess'))
        onSuccess()
        closeDialog()
        reset()
      } catch {
        toast.error(t('global.errors.unexpected'))
      } finally {
        setIsSubmitting(false)
      }
    })
  }, [
    values, cartItems, storeId, branchId,
    isDeliveryValid, setIsSubmitting, closeDialog, reset, onSuccess, t,
  ])

  // Enter — confirm checkout, but not when an interactive element has focus.
  // Select triggers are <button>s — Enter on them opens the dropdown, not the checkout.
  const CHECKOUT_MODES_ORDER = ['PAID', 'UNPAID', 'RESERVED', 'PREORDER', 'QUOTE'] as const
  useHotkeys(
    'enter',
    (e) => {
      const tag = (e.target as HTMLElement).tagName
      if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'].includes(tag)) return
      if (canSubmit) handleComplete()
    },
    { enableOnFormTags: true },
    [canSubmit, handleComplete]
  )

  // Alt+1-5 — switch checkout mode (PAID / UNPAID / RESERVED / PREORDER / QUOTE)
  // Using Alt instead of Ctrl to avoid conflicting with browser tab-switching (Ctrl+1-5)
  useHotkeys('alt+1', (e) => { e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[0] }) }, { enableOnFormTags: true })
  useHotkeys('alt+2', (e) => { e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[1] }) }, { enableOnFormTags: true })
  useHotkeys('alt+3', (e) => { e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[2] }) }, { enableOnFormTags: true })
  useHotkeys('alt+4', (e) => { e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[3] }) }, { enableOnFormTags: true })
  useHotkeys('alt+5', (e) => { e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[4] }) }, { enableOnFormTags: true })

  return (
    <DialogContent size="lg" className="overflow-hidden p-0 gap-0">
      <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
        <DialogTitle >{selectedStore?.name ?? '—'}</DialogTitle>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 justify-center md:justify-start">
          <Text size="xs">Sin dirección</Text>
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
        cartTotal={cartTotal}
        storeId={storeId}
        showDeliveryError={showDeliveryError}
        branchPaymentMethods={branchPaymentMethods}
      />

      {/* Footer */}
      <DialogFooter className="p-3 pt-0 lg:pb-4 lg:px-6 max-md:grid max-md:grid-cols-2">
        <Button
          type="button"
          size="lg"
          variant="destructive"
          onClick={closeDialog}
          startIcon={<X />}
        >
          {t('global.stepNavigation.cancel') || 'Cancelar'}
        </Button>

        <Button
          type="button"
          size="lg"
          onClick={handleComplete}
          disabled={!canSubmit}
          startIcon={<CheckCircle2 />}
        >
          {isSubmitting
            ? t('store.sales.pos.checkoutLoading')
            : t('store.sales.pos.checkout.confirm')}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
