"use client"

import { Building2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Item } from '@/features/global/components/item/item'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type { BranchItemProps } from '@/features/sales/types/components'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { cn } from '@/features/shadcn/utils/cn'


export function BranchItem({ branches }: BranchItemProps) {
  const tCheckout = useTranslations('sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  const selectedBranch =
    branches.find((b) => b.id === values.pickupBranchId) ??
    branches.find((b) => b.isMain)

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="md"
      icon={<Building2 size={16} />}
      layout="horizontal"
      label="Sucursal"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        <div className="flex items-center gap-2">
          <Typography variant="muted">
            {selectedBranch?.name ?? tCheckout('fulfillment.sameBranch')}
          </Typography>
          {(hovered || open) && (
            <DropDrawer open={open} onOpenChange={setOpen}>
              <DropDrawerTrigger asChild>
                <SummaryEditButton />
              </DropDrawerTrigger>
              <DropDrawerContent className="w-48 p-1">
                {branches.map((branch) => {
                  const isActive =
                    values.pickupBranchId === branch.id ||
                    (!values.pickupBranchId && branch.isMain)
                  return (
                    <DropDrawerItem
                      key={branch.id}
                      onSelect={() => {
                        setValues({ pickupBranchId: branch.id })
                        setOpen(false)
                      }}
                      asChild
                    >
                      <Item
                        icon={<Building2 size={16} />}
                        hover="primary"
                        variant={isActive ? 'primary' : 'ghost'}
                        size="sm"
                        className={cn(isActive ? 'text-foreground' : 'text-muted-foreground')}
                        label={branch.name}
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
