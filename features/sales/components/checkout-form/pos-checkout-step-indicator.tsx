"use client"

import { CreditCard, ShoppingCart, Truck } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { GenericStepIndicator } from '@/features/global/multi-step-form/components/generic-step-indicator'
import type { StepConfig } from '@/features/global/multi-step-form/types'
import type { StepIndicatorProps } from '@/features/global/multi-step-form/types/step-config'

const CHECKOUT_STEP_ICONS = [ShoppingCart, CreditCard, Truck]

export function PosCheckoutStepIndicator(props: StepIndicatorProps) {
  const t = useTranslations('store.sales.pos.checkout.steps')

  const stepConfigs: StepConfig[] = [
    { id: 1, label: t('order.label'), description: t('order.description') },
    { id: 2, label: t('payment.label'), description: t('payment.description') },
    { id: 3, label: t('fulfillment.label'), description: t('fulfillment.description') },
  ]

  return (
    <GenericStepIndicator
      {...props}
      stepConfigs={stepConfigs}
      stepIcons={CHECKOUT_STEP_ICONS}
    />
  )
}
