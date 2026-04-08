"use client"

import { Package, Truck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Item } from '@/features/global/components/item/item'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type { PosFulfillmentType } from '@/features/sales/types/order-creation.types'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { cn } from '@/features/shadcn/utils/cn'

const FULFILLMENT_OPTIONS: { value: PosFulfillmentType; icon: React.ElementType; labelKey: string }[] = [
  { value: 'PICKUP', icon: Package, labelKey: 'fulfillment.pickup' },
  { value: 'DELIVERY', icon: Truck, labelKey: 'fulfillment.delivery' },
]

export function ModalityItem() {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  const current = FULFILLMENT_OPTIONS.find((o) => o.value === values.fulfillmentType)
  const CurrentIcon = current?.icon ?? Package

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="md"
      icon={<CurrentIcon size={16} />}
      className='py-1 px-1.5'
      iconVariant='primary'
      layout="horizontal"
      label="Modalidad"
      description={current ? tCheckout(current.labelKey as Parameters<typeof tCheckout>[0]) : '—'}
      interactive={isMobile}
      onClick={isMobile ? () => setOpen(true) : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        (hovered || open || isMobile) ? (
          <DropDrawer open={open} onOpenChange={setOpen}>
            <DropDrawerTrigger asChild>
              <SummaryEditButton />
            </DropDrawerTrigger>
            <DropDrawerContent>
              {FULFILLMENT_OPTIONS.map(({ value, icon: Icon, labelKey }) => {
                const isActive = values.fulfillmentType === value
                return (
                  <DropDrawerItem
                    key={value}
                    onSelect={() => {
                      setValues({ fulfillmentType: value })
                      setOpen(false)
                    }}
                    asChild
                  >
                    <Item
                      icon={<Icon size={16} />}
                      iconVariant={isActive ? 'primary' : 'ghost'}
                      hover="primary"
                      variant={isActive ? 'primary' : 'ghost'}
                      showStatusDot={isActive}
                      interactive
                      size="sm"
                      className={cn(isActive ? 'text-foreground' : 'text-muted-foreground')}
                      label={tCheckout(labelKey as Parameters<typeof tCheckout>[0])}
                    />
                  </DropDrawerItem>
                )
              })}
            </DropDrawerContent>
          </DropDrawer>
        ) : null
      }
    />
  )
}
