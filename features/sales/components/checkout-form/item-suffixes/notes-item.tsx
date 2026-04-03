"use client"

import { FileText } from 'lucide-react'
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

export function NotesItem() {
  const tCheckout = useTranslations('sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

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
      icon={<FileText size={16} />}
      layout="horizontal"
      label={tCheckout('order.notes')}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        <div className="flex items-center gap-2">
          <Typography variant="muted" className={!hasNotes ? 'opacity-50' : undefined}>
            {displayNotes}
          </Typography>
          {(hovered || open) && (
            <DropDrawer open={open} onOpenChange={setOpen}>
              <DropDrawerTrigger asChild>
                <SummaryEditButton />
              </DropDrawerTrigger>
              <DropDrawerContent className="w-72 p-3">
                <textarea
                  value={values.notes}
                  onChange={(e) => setValues({ notes: e.target.value })}
                  placeholder={tCheckout('order.notesPlaceholder')}
                  rows={4}
                  className="w-full resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 outline-none border border-border rounded-md p-2 focus:border-ring transition-colors"
                />
              </DropDrawerContent>
            </DropDrawer>
          )}
        </div>
      }
    />
  )
}
