"use client"

import { Package, Truck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Item } from '@/features/global/components/item/item'
import { Typography } from '@/features/global/components/typography/typography/typography'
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
  const tCheckout = useTranslations('sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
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
      layout="horizontal"
      label="Modalidad"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        <div className="flex items-center gap-2">
          <Typography variant="muted">
            {current ? tCheckout(current.labelKey as Parameters<typeof tCheckout>[0]) : '—'}
          </Typography>
          {(hovered || open) && (
            <DropDrawer open={open} onOpenChange={setOpen}>
              <DropDrawerTrigger asChild>
                <SummaryEditButton />
              </DropDrawerTrigger>
              <DropDrawerContent className="w-48 p-1">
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
                        hover="primary"
                        variant={isActive ? 'primary' : 'ghost'}
                        size="sm"
                        className={cn(isActive ? 'text-foreground' : 'text-muted-foreground')}
                        label={tCheckout(labelKey as Parameters<typeof tCheckout>[0])}
                      />
                    </DropDrawerItem>
                  )
                })}
              </DropDrawerContent>
            </DropDrawer>
          )}
        </div>
      }
    />
  )
}
