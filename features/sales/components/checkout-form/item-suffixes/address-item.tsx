"use client"

import { MapPin } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { InputField } from '@/features/global/components/form'
import { Item } from '@/features/global/components/item/item'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer'
import { Text } from '@/features/global/components/typography/text/text'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type { AddressItemProps } from '@/features/sales/types/components'

export function AddressItem({ showDeliveryError }: AddressItemProps) {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const isMobile = useIsMobile()
  const { values, setValues } = usePosCheckoutContext()
  const [hovered, setHovered] = useState(false)
  // Auto-open on mount — the component only renders when DELIVERY is selected,
  // so mounting means the user just switched to delivery.
  const [open, setOpen] = useState(true)

  useHotkeys('d', (e) => { e.preventDefault(); setOpen(true) }, { enableOnFormTags: false })

  const addr = values.deliveryAddress
  const handleAddrChange = (field: keyof typeof addr, value: string) => {
    setValues({ deliveryAddress: { ...addr, [field]: value } })
  }

  const hasAddress = addr.street.trim() || addr.city.trim()
  const description = hasAddress
    ? [addr.street, addr.city].filter(Boolean).join(', ')
    : tCheckout('fulfillment.address.empty')

  const hasError = showDeliveryError && (!addr.street.trim() || !addr.city.trim() || !addr.country.trim())

  const formContent = (
    <div className="flex flex-col gap-3 p-3">
      <InputField
        label={tCheckout('fulfillment.address.street')}
        placeholder={tCheckout('fulfillment.address.streetPlaceholder')}
        value={addr.street}
        onChange={(e) => handleAddrChange('street', e.target.value)}
        isRequired
      />
      <div className="grid grid-cols-2 gap-2">
        <InputField
          label={tCheckout('fulfillment.address.city')}
          placeholder={tCheckout('fulfillment.address.cityPlaceholder')}
          value={addr.city}
          onChange={(e) => handleAddrChange('city', e.target.value)}
          isRequired
        />
        <InputField
          label={tCheckout('fulfillment.address.state')}
          placeholder={tCheckout('fulfillment.address.statePlaceholder')}
          value={addr.state}
          onChange={(e) => handleAddrChange('state', e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <InputField
          label={tCheckout('fulfillment.address.zipCode')}
          placeholder={tCheckout('fulfillment.address.zipCodePlaceholder')}
          value={addr.zipCode}
          onChange={(e) => handleAddrChange('zipCode', e.target.value)}
        />
        <InputField
          label={tCheckout('fulfillment.address.country')}
          placeholder={tCheckout('fulfillment.address.countryPlaceholder')}
          value={addr.country}
          onChange={(e) => handleAddrChange('country', e.target.value)}
          isRequired
        />
      </div>
      <InputField
        label={tCheckout('fulfillment.address.notes')}
        placeholder={tCheckout('fulfillment.address.notesPlaceholder')}
        value={addr.notes}
        onChange={(e) => handleAddrChange('notes', e.target.value)}
      />
      {hasError && (
        <Text size="caption" tone="destructive">{tCheckout('fulfillment.address.required')}</Text>
      )}
    </div>
  )

  const trigger = (hovered || open || isMobile) ? <SummaryEditButton /> : <ShortcutHint keys={['D']} size="sm" />

  return (
    <Item
      size="sm"
      variant="plain"
      hover="primary"
      padding="sm"
      rounded="control"
      className='py-1 px-1.5'
      icon={<MapPin size={16} />}
      iconVariant={hasError ? 'destructive' : 'primary'}
      layout="horizontal"
      label={tCheckout('fulfillment.address.title')}
      description={description}
      interactive={isMobile}
      onClick={isMobile ? () => setOpen(true) : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        <PopoverDrawer
          trigger={trigger}
          title={tCheckout('fulfillment.address.title')}
          hideTitle
          padded={false}
          // w-72 (not the default w-80): the panel is end-aligned to the edit button and must fit inside the dialog
          contentClassName="w-72"
          // No portal — renders inside the Dialog DOM so FocusScope lets Tab work naturally
          portal={false}
          open={open}
          onOpenChange={setOpen}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            requestAnimationFrame(() => {
              const first = document.querySelector<HTMLInputElement>('[data-slot="popover-content"] input')
              first?.focus()
            })
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          {formContent}
        </PopoverDrawer>
      }
    />
  )
}
