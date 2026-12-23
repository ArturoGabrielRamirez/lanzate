"use client"

import { Package } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { Item } from '@/features/global/components/item/item'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { FULFILLMENT_MODALITY_OPTIONS } from '@/features/sales/constants'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import { resolveBranchFulfillmentOptions } from '@/features/sales/utils/resolve-branch-fulfillment-options'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { cn } from '@/features/shadcn/utils/cn'

export function ModalityItem() {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const { selectedBranch } = useSelectedBranch()
  const { selectedStore } = useSelectedStore()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  useHotkeys('l', (e) => { e.preventDefault(); setOpen(true) }, { enableOnFormTags: false })

  const fulfillmentOptions = resolveBranchFulfillmentOptions(
    selectedBranch,
    selectedStore?.defaultFulfillmentType,
    values.fulfillmentType
  )
  const current = FULFILLMENT_MODALITY_OPTIONS.find((o) => o.value === fulfillmentOptions.resolvedFulfillmentType)
  const CurrentIcon = current?.icon ?? Package

  return (
    <Item
      size="sm"
      variant="plain"
      hover="primary"
      padding="sm"
      rounded="control"
      icon={<CurrentIcon size={16} />}
      className='py-1 px-1.5'
      iconVariant='primary'
      layout="horizontal"
      label={tCheckout('order.modalityLabel')}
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
            <DropDrawerContent
              title={tCheckout('order.modalityLabel')}
              description={tCheckout('order.modalityHelp')}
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
              {FULFILLMENT_MODALITY_OPTIONS
                .filter(({ value }) => fulfillmentOptions.allowedModes.includes(value))
                .map(({ value, icon: Icon, labelKey }) => {
                  const isActive = fulfillmentOptions.resolvedFulfillmentType === value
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
              </div>
            </DropDrawerContent>
          </DropDrawer>
        ) : (
          <ShortcutHint keys={['L']} size="sm" />
        )
      }
    />
  )
}
