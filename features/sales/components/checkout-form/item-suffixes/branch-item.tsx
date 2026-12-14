"use client"

import { Building2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { Item } from '@/features/global/components/item/item'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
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


/**
 * Pickup branch of the sale (M3): the customer may pick it up at another
 * branch, and the stock then leaves from there. Only branches that take
 * pickups are offered; empty means the till's own branch.
 */
export function BranchItem({ branches, currentBranchId }: BranchItemProps) {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  useHotkeys('b', (e) => { e.preventDefault(); setOpen(true) }, { enableOnFormTags: false })

  const pickupBranchId = values.pickupBranchId || currentBranchId
  const pickupBranches = branches.filter((b) => b.supportsPickup)
  const selectedBranch = branches.find((b) => b.id === pickupBranchId)

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="control"
      icon={<Building2 size={16} />}
      className='py-1 px-1.5'
      iconVariant='primary'
      layout="horizontal"
      label={tCheckout('fulfillment.branchLabel')}
      description={selectedBranch?.name ?? tCheckout('fulfillment.sameBranch')}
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
            <DropDrawerContent
              title={tCheckout('fulfillment.branchLabel')}
              description={tCheckout('fulfillment.branchHelp')}
              onOpenAutoFocus={(e) => {
                e.preventDefault()
                requestAnimationFrame(() => {
                  const first = document.querySelector<HTMLElement>('[data-slot="drop-drawer-content"] [data-slot="drop-drawer-item"]')
                  first?.focus()
                })
              }}
              onCloseAutoFocus={(e) => e.preventDefault()}
            >
              <div className="flex flex-col gap-2 px-3 pb-1 md:gap-0 md:px-0 md:pb-0">
              {pickupBranches.map((branch) => {
                const isActive = pickupBranchId === branch.id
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
                      iconVariant={isActive ? 'primary' : 'ghost'}
                      hover="primary"
                      variant={isActive ? 'primary' : 'ghost'}
                      showStatusDot={isActive}
                      interactive
                      size="sm"
                      className={cn(isActive ? 'text-foreground' : 'text-muted-foreground')}
                      label={branch.name}
                    />
                  </DropDrawerItem>
                )
              })}
              </div>
            </DropDrawerContent>
          </DropDrawer>
        ) : (
          <ShortcutHint keys={['B']} size="sm" />
        )
      }
    />
  )
}
