"use client"

import { useTranslations } from 'next-intl'
import { startTransition, useCallback, useMemo } from 'react'
import { toast } from 'sonner'

import { DialogContent, DialogHeader, DialogTitle } from '@/features/global/components/dialog/dialog'
import { Step, Stepper } from '@/features/global/components/stepper'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { createPosOrderAction } from '@/features/sales/actions'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { PosCheckoutStepIndicator } from '@/features/sales/components/checkout-form/pos-checkout-step-indicator'
import { CheckoutFulfillmentStep } from '@/features/sales/components/checkout-form/steps/checkout-fulfillment-step'
import { CheckoutOrderStep } from '@/features/sales/components/checkout-form/steps/checkout-order-step'
import { CheckoutPaymentStep } from '@/features/sales/components/checkout-form/steps/checkout-payment-step'
import { enqueuePendingOrder } from '@/features/sales/data/pending-orders-queue.data'
import type { PosCheckoutFormContentProps } from '@/features/sales/types/checkout-form.types'
import { mapCheckoutFormToOrderInput } from '@/features/sales/utils/map-checkout-form-to-order-input'

export function PosCheckoutFormContent({
  cartItems,
  storeId,
  branchId,
  onSuccess,
}: PosCheckoutFormContentProps) {
  const t = useTranslations()
  const {
    step,
    setStep,
    isStepValid,
    isSubmitting,
    setIsSubmitting,
    values,
    closeDialog,
    reset,
  } = usePosCheckoutContext()

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems]
  )

  const handleComplete = useCallback(async () => {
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
      }).catch(() => {})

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
  }, [values, cartItems, storeId, branchId, setIsSubmitting, closeDialog, reset, onSuccess, t])

  return (
    <DialogContent size="lg" className="overflow-hidden p-0">
      <DialogHeader className="px-6 pt-6 pb-0">
        <DialogTitle className="flex items-center justify-between">
          <span>{t('sales.pos.checkout.title')}</span>
          <span className="text-base font-semibold text-muted-foreground">
            {formatCurrency(cartTotal)}
          </span>
        </DialogTitle>
      </DialogHeader>

      <div className="px-4 pb-2">
        <Stepper
          currentStep={step}
          onStepChange={setStep}
          onFinalStepCompleted={handleComplete}
          onExitFlow={closeDialog}
          stepValidation={isStepValid}
          allowStepClick
          renderStepIndicator={(props) => <PosCheckoutStepIndicator {...props} />}
          navigationConfig={{
            backButtonText: t('global.stepNavigation.back'),
            nextButtonText: t('global.stepNavigation.next'),
            completeButtonText: isSubmitting
              ? t('sales.pos.checkoutLoading')
              : t('sales.pos.checkout.confirm'),
            showBackOnFirstStep: true,
            exitFlowTooltip: t('global.stepNavigation.cancel'),
          }}
        >
          <Step>
            <CheckoutOrderStep />
          </Step>
          <Step>
            <CheckoutPaymentStep cartTotal={cartTotal} />
          </Step>
          <Step>
            <CheckoutFulfillmentStep storeId={storeId} />
          </Step>
        </Stepper>
      </div>
    </DialogContent>
  )
}
