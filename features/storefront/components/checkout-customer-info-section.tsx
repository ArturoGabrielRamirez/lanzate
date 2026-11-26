'use client'

import { Mail, Phone, User } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { StorefrontInputField } from '@/features/storefront/components/ui/storefront-input-field'

export function CheckoutCustomerInfoSection() {
  const t = useTranslations('storefront.checkout')

  return (
    <div className="space-y-4">
      <StorefrontInputField
        name="customerName"
        label={t('customerInfo.name')}
        placeholder={t('customerInfo.placeholders.name')}
        startIcon={<User className="h-4 w-4" />}
        isRequired
      />

      <StorefrontInputField
        name="customerEmail"
        type="email"
        label={t('customerInfo.email')}
        placeholder={t('customerInfo.placeholders.email')}
        startIcon={<Mail className="h-4 w-4" />}
        isRequired
      />

      <StorefrontInputField
        name="customerPhone"
        type="tel"
        label={t('customerInfo.phone')}
        placeholder={t('customerInfo.placeholders.phone')}
        startIcon={<Phone className="h-4 w-4" />}
      />
    </div>
  )
}
