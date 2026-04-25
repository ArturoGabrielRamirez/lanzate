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
import { Item } from '@/features/global/components/item/item'
import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { createPosOrderAction, getLastSaleNumberAction } from '@/features/sales/actions'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { CheckoutSingleStep } from '@/features/sales/components/checkout-form/steps/checkout-single-step'
import { MODES_WITHOUT_PAYMENT } from '@/features/sales/constants/pos'
import { enqueuePendingOrder } from '@/features/sales/data/pending-orders-queue.data'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosCheckoutFormContentProps } from '@/features/sales/types/checkout-form.types'
import { calculateRoundedTotal } from '@/features/sales/utils/calculate-rounded-total'
import { calculateShippingCost } from '@/features/sales/utils/calculate-shipping-cost'
import { mapCheckoutFormToOrderInput } from '@/features/sales/utils/map-checkout-form-to-order-input'
import { resolveBranchFulfillmentOptions } from '@/features/sales/utils/resolve-branch-fulfillment-options'
import { getBranchPaymentMethodsAction } from '@/features/stores/actions/get-branch-payment-methods.action'
import { getMainBranchPaymentMethodsAction } from '@/features/stores/actions/get-main-branch-payment-methods.action'
import { getStoreCheckoutSettingsAction } from '@/features/stores/actions/get-store-checkout-settings.action'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

export function PosCheckoutFormContent({
  cartItems,
  storeId,
  branchId,
  taxRate,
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
  const { selectedBranch } = useSelectedBranch()
  const [orderNumber, setOrderNumber] = useState<number | null>(null)
  const [showDeliveryError, setShowDeliveryError] = useState(false)
  const [branchPaymentMethods, setBranchPaymentMethods] = useState<BranchPaymentMethodRow[] | null>(null)
  const [checkoutSettings, setCheckoutSettings] = useState<CheckoutSettingsRow | null>(null)
  const fulfillmentOptions = resolveBranchFulfillmentOptions(
    selectedBranch,
    selectedStore?.defaultFulfillmentType,
    values.fulfillmentType
  )
  const effectiveFulfillmentType = fulfillmentOptions.resolvedFulfillmentType

  useEffect(() => {
    if (!storeId) return
    getLastSaleNumberAction(storeId).then((result) => {
      if (!result.hasError && result.payload != null) {
        setOrderNumber(result.payload)
      }
    })
  }, [storeId])

  // Fetch checkout settings + branch payment methods in parallel.
  // If perBranchPaymentMethods is disabled, use the main branch's methods instead.
  // After resolving methods, fix any payment rows that use a now-disabled method.
  useEffect(() => {
    if (!branchId || !storeId) return

    Promise.all([
      getBranchPaymentMethodsAction(branchId, storeId),
      getStoreCheckoutSettingsAction(storeId),
    ]).then(async ([branchMethodsResult, settingsResult]) => {
      const settings = !settingsResult.hasError && settingsResult.payload
        ? settingsResult.payload
        : null
      setCheckoutSettings(settings)

      let methods: BranchPaymentMethodRow[] | null = null

      if (settings && !settings.perBranchPaymentMethods) {
        const mainResult = await getMainBranchPaymentMethodsAction(storeId)
        if (!mainResult.hasError && mainResult.payload) {
          methods = mainResult.payload
        }
      } else if (!branchMethodsResult.hasError && branchMethodsResult.payload) {
        methods = branchMethodsResult.payload
      }

      if (methods !== null) {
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

  const shippingCost = useMemo(
    () => calculateShippingCost(cartTotal, effectiveFulfillmentType, checkoutSettings?.shippingFlatRate, checkoutSettings?.shippingFreeAbove),
    [cartTotal, effectiveFulfillmentType, checkoutSettings?.shippingFlatRate, checkoutSettings?.shippingFreeAbove]
  )

  const taxTotal = useMemo(
    () => calculateRoundedTotal(cartTotal * (taxRate / 100), selectedStore?.roundTotals ?? false),
    [cartTotal, taxRate, selectedStore?.roundTotals]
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

  const isBalanced = Math.abs(allocatedTotal - (cartTotal + shippingCost)) < 0.01
  const isPaymentValid =
    !modeRequiresPayment ||
    ['RESERVED', 'PREORDER'].includes(values.checkoutMode) ||
    (values.payments.length > 0 && isBalanced)

  const isDelivery = effectiveFulfillmentType === 'DELIVERY'
  const addr = values.deliveryAddress
  const isDeliveryValid = !isDelivery || (!!addr.street.trim() && !!addr.city.trim() && !!addr.country.trim())

  const hasNoPaymentMethods = branchPaymentMethods !== null && branchPaymentMethods.length === 0
  const hasNoFulfillmentSupport = fulfillmentOptions.isBlocked
  const hasOutOfStockItems = cartItems.some((i) => i.outOfStock === true)
  const stockBlocksSubmit = hasOutOfStockItems && ['PAID', 'RESERVED'].includes(values.checkoutMode)
  const orderTotal = calculateRoundedTotal(cartTotal + shippingCost, selectedStore?.roundTotals ?? false)
  const belowMinimum = checkoutSettings?.minimumOrderAmount != null && orderTotal < checkoutSettings.minimumOrderAmount
  const isNotesRequired = selectedStore?.notesRequirement === 'REQUIRED'
  const isNotesFilled = values.notes.trim().length > 0
  const isCustomerRequired = selectedStore?.customerRequirement === 'REQUIRED'
  const hasCustomerData = !!(values.customerName || values.customerPhone || values.customerEmail)
  const canSubmit = isPaymentValid && isDeliveryValid && !isSubmitting
    && !(modeRequiresPayment && hasNoPaymentMethods)
    && !stockBlocksSubmit
    && !hasNoFulfillmentSupport
    && !belowMinimum
    && (!isNotesRequired || isNotesFilled)
    && (!isCustomerRequired || hasCustomerData)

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
    const resolvedFormState = {
      ...values,
      fulfillmentType: effectiveFulfillmentType,
      pickupBranchId: effectiveFulfillmentType === 'PICKUP' ? values.pickupBranchId : '',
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
      shippingTotal: shippingCost,
      taxRate,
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
    isDeliveryValid, setIsSubmitting, closeDialog, reset, onSuccess, t, shippingCost, effectiveFulfillmentType,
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

  const payLaterEnabled = checkoutSettings?.payLaterEnabled !== false

  // Alt+1-5 — switch checkout mode. Alt+2 (UNPAID) is blocked when payLaterEnabled is false.
  useHotkeys('alt+1', (e) => { e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[0] }) }, { enableOnFormTags: true })
  useHotkeys('alt+2', (e) => { e.preventDefault(); if (payLaterEnabled) setValues({ checkoutMode: CHECKOUT_MODES_ORDER[1] }) }, { enableOnFormTags: true })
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
        taxTotal={taxTotal}
        shippingTotal={shippingCost}
        storeId={storeId}
        showDeliveryError={showDeliveryError}
        branchPaymentMethods={branchPaymentMethods}
        checkoutSettings={checkoutSettings}
        selectedStore={selectedStore}
      />

      {/* Footer */}
      <DialogFooter className="p-3 pt-0 lg:pb-4 lg:px-6 flex-col gap-2">
        {belowMinimum && (
          <p className="text-xs text-amber-600 dark:text-amber-400 w-full text-center">
            {t('store.sales.pos.minimumOrderWarning', { amount: formatCurrency(checkoutSettings!.minimumOrderAmount!) })}
          </p>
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
        <div className="grid grid-cols-2 gap-2 max-md:grid-cols-2 w-full">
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
        </div>
      </DialogFooter>
    </DialogContent>
  )
}
