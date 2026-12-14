"use client"

import { FileText } from 'lucide-react'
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

export function NotesItem() {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const { selectedStore } = useSelectedStore()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  useHotkeys('n', (e) => { e.preventDefault(); setOpen(true) }, { enableOnFormTags: false })

  if (selectedStore?.notesRequirement === 'NONE') {
    return null
  }

  const hasNotes = values.notes.trim().length > 0
  const displayNotes = hasNotes
    ? values.notes.trim().slice(0, 24) + (values.notes.trim().length > 24 ? '…' : '')
    : tCheckout('order.noNotes')

  const trigger = (hovered || open || isMobile) ? <SummaryEditButton /> : <ShortcutHint keys={['N']} size="sm" />

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="control"
      className='py-1 px-1.5'
      icon={<FileText size={16} />}
      iconVariant='primary'
      layout="horizontal"
      label={tCheckout('order.notes')}
      description={displayNotes}
      interactive={isMobile}
      onClick={isMobile ? () => setOpen(true) : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        <PopoverDrawer
          trigger={trigger}
          title={tCheckout('order.notes')}
          description={tCheckout('order.notesHelp')}
          contentClassName="w-72"
          // No portal: renders inside the Dialog DOM so Tab stays in its focus scope
          portal={false}
          open={open}
          onOpenChange={setOpen}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <FocusFirstField>
            <InputField
              as="textarea"
              rows={4}
              label={tCheckout('order.notes')}
              hideLabel
              placeholder={tCheckout('order.notesPlaceholder')}
              value={values.notes}
              onChange={(e) => setValues({ notes: e.target.value })}
              inputClassName="field-sizing-fixed resize-none"
            />
          </FocusFirstField>
        </PopoverDrawer>
      }
    />
  )
}
