"use client"

import { User } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { InputField } from '@/features/global/components/form'
import { Item } from '@/features/global/components/item/item'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { FocusFirstField } from '@/features/sales/components/checkout-form/item-suffixes/focus-first-field'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'

export function CustomerItem() {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const { selectedStore } = useSelectedStore()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  useHotkeys('u', (e) => { e.preventDefault(); setOpen(true) }, { enableOnFormTags: false })

  if (selectedStore?.customerRequirement === 'NONE') {
    return null
  }

  const displayName =
    values.customerName.trim() || values.customerPhone.trim() || tCheckout('customer.anonymous')

  // The store requires a customer and none was filled in: the item turns red
  const isMissing =
    selectedStore?.customerRequirement === 'REQUIRED' &&
    !(values.customerName || values.customerPhone || values.customerEmail)

  const trigger = (hovered || open || isMobile) ? <SummaryEditButton /> : <ShortcutHint keys={['U']} size="sm" />

  return (
    <Item
      size="sm"
      variant={isMissing ? 'destructive' : 'ghost'}
      hover="primary"
      padding="sm"
      rounded="control"
      iconVariant={isMissing ? 'destructive' : 'primary'}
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
        <PopoverDrawer
          trigger={trigger}
          title={tCheckout('customer.title')}
          description={tCheckout('customer.help')}
          contentClassName="w-72"
          portal={false}
          open={open}
          onOpenChange={setOpen}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <FocusFirstField>
            <InputField
              label={tCheckout('customer.name')}
              placeholder={tCheckout('customer.namePlaceholder')}
              value={values.customerName}
              onChange={(e) => setValues({ customerName: e.target.value })}
            />
          </FocusFirstField>
        </PopoverDrawer>
      }
    />
  )
}
