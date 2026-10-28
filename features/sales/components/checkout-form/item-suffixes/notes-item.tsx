"use client"

import { FileText } from 'lucide-react'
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
import { Textarea } from '@/features/shadcn/components/ui/textarea'

export function NotesItem() {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const { selectedStore } = useSelectedStore()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useHotkeys('n', (e) => { e.preventDefault(); setOpen(true) }, { enableOnFormTags: false })

  if (selectedStore?.notesRequirement === 'NONE') {
    return null
  }

  const hasNotes = values.notes.trim().length > 0
  const displayNotes = hasNotes
    ? values.notes.trim().slice(0, 24) + (values.notes.trim().length > 24 ? '…' : '')
    : tCheckout('order.noNotes')

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="md"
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
        (hovered || open || isMobile) ? (
          <DropDrawer open={open} onOpenChange={setOpen}>
            <DropDrawerTrigger asChild>
              <SummaryEditButton />
            </DropDrawerTrigger>
            <DropDrawerContent
              onOpenAutoFocus={(e) => { e.preventDefault(); textareaRef.current?.focus() }}
              onCloseAutoFocus={(e) => e.preventDefault()}
            >
              <Textarea
                ref={textareaRef}
                value={values.notes}
                onChange={(e) => setValues({ notes: e.target.value })}
                placeholder={tCheckout('order.notesPlaceholder')}
                rows={4}
                className="field-sizing-fixed resize-none"
              />
            </DropDrawerContent>
          </DropDrawer>
        ) : (
          <ShortcutHint keys={['N']} size="sm" />
        )
      }
    />
  )
}
