"use client"

import { Search, User } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Item } from '@/features/global/components/item/item'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'

export function CustomerItem() {
  const tCheckout = useTranslations('sales.pos.checkout')
  const { values } = usePosCheckoutContext()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  const displayName =
    values.customerName.trim() || values.customerPhone.trim() || tCheckout('customer.anonymous')

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="md"
      icon={<User size={16} />}
      layout="horizontal"
      label="Cliente"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        <div className="flex items-center gap-2">
          <Typography variant="muted">{displayName}</Typography>
          {(hovered || open) && (
            <DropDrawer open={open} onOpenChange={setOpen}>
              <DropDrawerTrigger asChild>
                <SummaryEditButton />
              </DropDrawerTrigger>
              <DropDrawerContent className="w-72 p-3">
                <div className="flex flex-col gap-3">
                  <div className="relative flex items-center">
                    <Search size={14} className="absolute left-2.5 text-muted-foreground pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Buscar cliente..."
                      className="w-full rounded-md border border-input bg-transparent pl-8 pr-3 py-2 text-sm placeholder:text-muted-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                      readOnly
                    />
                  </div>
                  <Typography variant="muted" className="text-center text-xs py-4">
                    Búsqueda de clientes próximamente
                  </Typography>
                </div>
              </DropDrawerContent>
            </DropDrawer>
          )}
        </div>
      }
    />
  )
}
