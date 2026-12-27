'use client'

import {
  Building,
  Building2,
  Compass,
  Hash,
  Landmark,
  Mailbox,
  MapPin,
  MessageSquare,
  Route,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import { StorefrontInputField } from '@/features/storefront/components/ui/storefront-input-field'

export function CheckoutDeliveryAddressSection() {
  const t = useTranslations('storefront.checkout')

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <StorefrontInputField
        name="street"
        label={t('deliveryAddress.street')}
        placeholder={t('deliveryAddress.placeholders.street')}
        startIcon={<MapPin className="h-4 w-4" />}
        isRequired
      />

      <StorefrontInputField
        name="number"
        label={t('deliveryAddress.number')}
        placeholder={t('deliveryAddress.placeholders.number')}
        startIcon={<Hash className="h-4 w-4" />}
        isRequired
      />

      <StorefrontInputField
        name="floor"
        label={t('deliveryAddress.floor')}
        placeholder={t('deliveryAddress.placeholders.floor')}
        startIcon={<Building2 className="h-4 w-4" />}
        description={t('optional')}
      />

      <StorefrontInputField
        name="barrio"
        label={t('deliveryAddress.barrio')}
        placeholder={t('deliveryAddress.placeholders.barrio')}
        startIcon={<Compass className="h-4 w-4" />}
        description={t('optional')}
      />

      <div className="sm:col-span-2">
        <StorefrontInputField
          name="entreCalles"
          label={t('deliveryAddress.entreCalles')}
          placeholder={t('deliveryAddress.placeholders.entreCalles')}
          startIcon={<Route className="h-4 w-4" />}
          description={t('optional')}
        />
      </div>

      <StorefrontInputField
        name="city"
        label={t('deliveryAddress.city')}
        placeholder={t('deliveryAddress.placeholders.city')}
        startIcon={<Building className="h-4 w-4" />}
        isRequired
      />

      <StorefrontInputField
        name="province"
        label={t('deliveryAddress.province')}
        placeholder={t('deliveryAddress.placeholders.province')}
        startIcon={<Landmark className="h-4 w-4" />}
        isRequired
      />

      <StorefrontInputField
        name="postalCode"
        label={t('deliveryAddress.postalCode')}
        placeholder={t('deliveryAddress.placeholders.postalCode')}
        startIcon={<Mailbox className="h-4 w-4" />}
        isRequired
      />

      <StorefrontInputField
        name="deliveryNotes"
        label={t('deliveryAddress.deliveryNotes')}
        placeholder={t('deliveryAddress.placeholders.deliveryNotes')}
        startIcon={<MessageSquare className="h-4 w-4" />}
        description={t('optional')}
      />
    </div>
  )
}
