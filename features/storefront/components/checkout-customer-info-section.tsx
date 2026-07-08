'use client'

import { useTranslations } from 'next-intl'

import { Input } from '@/features/shadcn/components/ui/input'
import { Label } from '@/features/shadcn/components/ui/label'
import type { CheckoutCustomerInfoSectionProps } from '@/features/storefront/types/checkout.types'

export function CheckoutCustomerInfoSection({ register, errors }: CheckoutCustomerInfoSectionProps) {
  const t = useTranslations('storefront.checkout')

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">{t('customerInfo.title')}</h2>

      <div className="space-y-2">
        <Label htmlFor="customerName">
          {t('customerInfo.name')} <span className="text-destructive">*</span>
        </Label>
        <Input id="customerName" {...register('customerName')} />
        {errors.customerName && (
          <p className="text-xs text-destructive">{errors.customerName.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="customerEmail">
          {t('customerInfo.email')} <span className="text-destructive">*</span>
        </Label>
        <Input id="customerEmail" type="email" {...register('customerEmail')} />
        {errors.customerEmail && (
          <p className="text-xs text-destructive">{errors.customerEmail.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="customerPhone">{t('customerInfo.phone')}</Label>
        <Input id="customerPhone" type="tel" {...register('customerPhone')} />
      </div>
    </section>
  )
}
