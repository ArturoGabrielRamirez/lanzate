"use client"

import { User } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { Item } from '@/features/global/components/item/item'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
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
  const { values, setValues } = usePosCheckoutContext()
  const { selectedStore } = useSelectedStore()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useHotkeys('u', (e) => { e.preventDefault(); setOpen(true) }, { enableOnFormTags: false })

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
      label={tCheckout('customer.label')}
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
            <DropDrawerContent
              onOpenAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus() }}
              onCloseAutoFocus={(e) => e.preventDefault()}
            >
              <input
                ref={inputRef}
                type="text"
                value={values.customerName}
                onChange={(e) => setValues({ customerName: e.target.value })}
                placeholder={tCheckout('customer.namePlaceholder')}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
              />
            </DropDrawerContent>
          </DropDrawer>
        ) : (
          <ShortcutHint keys={['U']} size="sm" />
        )
      }
    />
  )
}
