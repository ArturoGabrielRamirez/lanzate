"use client"

import { Search, User } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Item } from '@/features/global/components/item/item'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'

export function CustomerItem() {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values } = usePosCheckoutContext()
  const { selectedStore } = useSelectedStore()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  if (selectedStore?.customerRequirement === 'NONE') {
    return null
  }

  const displayName =
    values.customerName.trim() || values.customerPhone.trim() || tCheckout('customer.anonymous')

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="md"
      iconVariant='primary'
      icon={<User size={16} />}
      className='py-1 px-1.5'
      layout="horizontal"
      label="Cliente"
      description={displayName}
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
                <p className="text-center text-xs text-muted-foreground py-4">
                  Búsqueda de clientes próximamente
                </p>
              </div>
            </DropDrawerContent>
          </DropDrawer>
        ) : null
      }
    />
  )
}
