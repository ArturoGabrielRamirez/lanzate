'use client'

import { useTranslations } from 'next-intl'

import { Input } from '@/features/shadcn/components/ui/input'
import { Label } from '@/features/shadcn/components/ui/label'
import type { CheckoutDeliveryAddressSectionProps } from '@/features/storefront/types/checkout.types'

export function CheckoutDeliveryAddressSection({ register, errors }: CheckoutDeliveryAddressSectionProps) {
  const t = useTranslations('storefront.checkout')

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">{t('deliveryAddress.title')}</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="street">
            {t('deliveryAddress.street')} <span className="text-destructive">*</span>
          </Label>
          <Input id="street" {...register('street')} />
          {errors.street && (
            <p className="text-xs text-destructive">{errors.street.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="number">
            {t('deliveryAddress.number')} <span className="text-destructive">*</span>
          </Label>
          <Input id="number" {...register('number')} />
          {errors.number && (
            <p className="text-xs text-destructive">{errors.number.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="floor">
            {t('deliveryAddress.floor')}
            <span className="ml-1 text-xs text-muted-foreground">({t('optional')})</span>
          </Label>
          <Input id="floor" {...register('floor')} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="barrio">
            {t('deliveryAddress.barrio')}
            <span className="ml-1 text-xs text-muted-foreground">({t('optional')})</span>
          </Label>
          <Input id="barrio" {...register('barrio')} />
        </div>

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="entreCalles">
            {t('deliveryAddress.entreCalles')}
            <span className="ml-1 text-xs text-muted-foreground">({t('optional')})</span>
          </Label>
          <Input id="entreCalles" {...register('entreCalles')} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="city">
            {t('deliveryAddress.city')} <span className="text-destructive">*</span>
          </Label>
          <Input id="city" {...register('city')} />
          {errors.city && (
            <p className="text-xs text-destructive">{errors.city.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="province">
            {t('deliveryAddress.province')} <span className="text-destructive">*</span>
          </Label>
          <Input id="province" {...register('province')} />
          {errors.province && (
            <p className="text-xs text-destructive">{errors.province.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="postalCode">
            {t('deliveryAddress.postalCode')} <span className="text-destructive">*</span>
          </Label>
          <Input id="postalCode" {...register('postalCode')} />
          {errors.postalCode && (
            <p className="text-xs text-destructive">{errors.postalCode.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="deliveryNotes">
            {t('deliveryAddress.deliveryNotes')}
            <span className="ml-1 text-xs text-muted-foreground">({t('optional')})</span>
          </Label>
          <Input id="deliveryNotes" {...register('deliveryNotes')} />
        </div>
      </div>
    </section>
  )
}
