"use client"

import { CheckCircle2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { startTransition, useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/features/global/components/button/button'
import {
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { Title } from '@/features/global/components/typography/title/title'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { createPosOrderAction } from '@/features/sales/actions'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { CheckoutSingleStep } from '@/features/sales/components/checkout-form/steps/checkout-single-step'
import { enqueuePendingOrder } from '@/features/sales/data/pending-orders-queue.data'
import type { PosCheckoutFormContentProps } from '@/features/sales/types/checkout-form.types'
import { mapCheckoutFormToOrderInput } from '@/features/sales/utils/map-checkout-form-to-order-input'

const MODES_WITHOUT_PAYMENT = ['UNPAID', 'QUOTE'] as const

export function PosCheckoutFormContent({
  cartItems,
  storeId,
  branchId,
  onSuccess,
}: PosCheckoutFormContentProps) {
  const t = useTranslations()
  const tCheckout = useTranslations('sales.pos.checkout')
  const {
    isSubmitting,
    setIsSubmitting,
    values,
    closeDialog,
    reset,
  } = usePosCheckoutContext()

  const [showDeliveryError, setShowDeliveryError] = useState(false)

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

      toast.success(t('sales.pos.checkoutQueued'))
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

        toast.success(t('sales.pos.checkoutSuccess'))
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

  return (
    <DialogContent size="lg" className="overflow-hidden p-0 gap-0">
      {/* Header */}
      <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
        <DialogTitle>
          <Title size='md'>{tCheckout('title')}</Title>
        </DialogTitle>
      </DialogHeader>

      {/* Body */}
      <CheckoutSingleStep
        cartTotal={cartTotal}
        storeId={storeId}
        showDeliveryError={showDeliveryError}
      />

      {/* Footer */}
      <DialogFooter className="lg:pb-4 lg:px-6">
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
            ? t('sales.pos.checkoutLoading')
            : t('sales.pos.checkout.confirm')}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
