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
import { useModalShortcutBlock } from '@/features/global/hooks/use-modal-shortcut-block'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { paymentCellFocus } from '@/features/sales/stores/payment-cell-focus'
import { paymentNavActive } from '@/features/sales/stores/payment-nav-active'
import { createPosOrderAction, getLastSaleNumberAction } from '@/features/sales/actions'
import { CheckoutConfirmView } from '@/features/sales/components/checkout-form/checkout-confirm-view'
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

  useModalShortcutBlock()

  const { selectedStore } = useSelectedStore()
  const [orderNumber, setOrderNumber] = useState<number | null>(null)
  const [showDeliveryError, setShowDeliveryError] = useState(false)
  const [branchPaymentMethods, setBranchPaymentMethods] = useState<BranchPaymentMethodRow[]>([])
  const [showConfirm, setShowConfirm] = useState(false)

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
  useEffect(() => {
    if (!branchId || !storeId) return
    getBranchPaymentMethodsAction(branchId, storeId).then((result) => {
      if (!result.hasError && result.payload) {
        setBranchPaymentMethods(result.payload)
      }
    })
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
  const isOver = allocatedTotal > cartTotal + 0.01
  const isPaymentValid =
    !modeRequiresPayment ||
    ['RESERVED', 'PREORDER'].includes(values.checkoutMode) ||
    (values.payments.length > 0 && (isBalanced || isOver))

  const isDelivery = values.fulfillmentType === 'DELIVERY'
  const addr = values.deliveryAddress
  const isDeliveryValid = !isDelivery || (!!addr.street.trim() && !!addr.city.trim() && !!addr.country.trim())

  const canSubmit = isPaymentValid && isDeliveryValid && !isSubmitting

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
          setShowConfirm(false)
          return
        }

        onSuccess(result.payload ?? undefined)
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

  // Enter — open confirm view, but not when an interactive element or dropdown has focus.
  // Block if any dropdown (DropDrawer or Radix Select) is open or focused.
  const CHECKOUT_MODES_ORDER = ['PAID', 'UNPAID', 'RESERVED', 'PREORDER', 'QUOTE'] as const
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

  // 1-5 — switch checkout mode. Disabled while confirm view is open.
  const isInsideDropdown = () =>
    !!(document.activeElement?.closest('[data-slot="drop-drawer-content"], [data-slot="select-content"]'))
  useHotkeys('1', (e) => { if (showConfirm || isInsideDropdown()) return; e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[0] }) }, { enableOnFormTags: false }, [showConfirm])
  useHotkeys('2', (e) => { if (showConfirm || isInsideDropdown()) return; e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[1] }) }, { enableOnFormTags: false }, [showConfirm])
  useHotkeys('3', (e) => { if (showConfirm || isInsideDropdown()) return; e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[2] }) }, { enableOnFormTags: false }, [showConfirm])
  useHotkeys('4', (e) => { if (showConfirm || isInsideDropdown()) return; e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[3] }) }, { enableOnFormTags: false }, [showConfirm])
  useHotkeys('5', (e) => { if (showConfirm || isInsideDropdown()) return; e.preventDefault(); setValues({ checkoutMode: CHECKOUT_MODES_ORDER[4] }) }, { enableOnFormTags: false }, [showConfirm])

  return (
    <DialogContent
      size="lg"
      className="overflow-hidden p-0 gap-0"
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
          cartTotal={cartTotal}
          cartItems={cartItems}
          isSubmitting={isSubmitting}
          onConfirm={handleComplete}
          onBack={() => setShowConfirm(false)}
        />
      ) : (
        <>
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
            <DialogTitle>{selectedStore?.name ?? '—'}</DialogTitle>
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
              shortcutKey="Esc"
            >
              {t('global.stepNavigation.cancel') || 'Cancelar'}
            </Button>

            <Button
              type="button"
              size="lg"
              onClick={() => setShowConfirm(true)}
              disabled={!canSubmit}
              startIcon={<CheckCircle2 />}
              shortcutKey="↵"
            >
              {t('store.sales.pos.checkout.confirm')}
            </Button>
          </DialogFooter>
        </>
      )}
    </DialogContent>
  )
}
