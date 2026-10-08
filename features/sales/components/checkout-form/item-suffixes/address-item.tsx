"use client"

import * as PopoverPrimitive from '@radix-ui/react-popover'
import { MapPin } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { InputField } from '@/features/global/components/form'
import { Item } from '@/features/global/components/item/item'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type { AddressItemProps } from '@/features/sales/types/components'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/features/shadcn/components/ui/drawer'
import { Popover, PopoverTrigger } from '@/features/shadcn/components/ui/popover'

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
        <p className="text-xs text-destructive">{tCheckout('fulfillment.address.required')}</p>
      )}
    </div>
  )

  const trigger = (hovered || open || isMobile) ? <SummaryEditButton /> : <ShortcutHint keys={['D']} size="sm" />

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="md"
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
        isMobile ? (
          <Drawer open={open} onOpenChange={setOpen}>
            <DrawerTrigger asChild>{trigger}</DrawerTrigger>
            <DrawerContent>
              <DrawerHeader className="sr-only">
                <DrawerTitle>{tCheckout('fulfillment.address.title')}</DrawerTitle>
              </DrawerHeader>
              {formContent}
            </DrawerContent>
          </Drawer>
        ) : (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>{trigger}</PopoverTrigger>
            {/* No Portal — renders inside the Dialog DOM so FocusScope lets Tab work naturally */}
            <PopoverPrimitive.Content
              data-slot="popover-content"
              align="end"
              sideOffset={4}
              className="w-80 p-0 z-50 bg-popover text-popover-foreground rounded-md border shadow-md outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"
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
            </PopoverPrimitive.Content>
          </Popover>
        )
      }
    />
  )
}
