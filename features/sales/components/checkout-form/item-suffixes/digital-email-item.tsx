"use client"

import { Mail } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'

import { Item } from '@/features/global/components/item/item'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { isValidEmail } from '@/features/sales/utils/is-valid-email'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'

/**
 * The buyer's email, required when the cart has digital products
 * (sales-digital-delivery-plan.md, fase 6): the download link goes there.
 * Shown whatever the store's customer setting is; same row as "Cliente".
 */
export function DigitalEmailItem() {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const email = values.customerEmail.trim()
  const valid = isValidEmail(email)

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="md"
      iconVariant={valid ? 'primary' : 'warning'}
      icon={<Mail size={16} />}
      className='py-1 px-1.5'
      layout="horizontal"
      label={tCheckout('digital.emailLabel')}
      description={valid ? email : email ? tCheckout('digital.emailInvalid') : tCheckout('digital.emailMissing')}
      interactive={isMobile}
      onClick={isMobile ? () => setOpen(true) : undefined}
      suffix={
        <DropDrawer open={open} onOpenChange={setOpen}>
          <DropDrawerTrigger asChild>
            <SummaryEditButton aria-label={tCheckout('digital.emailLabel')} />
          </DropDrawerTrigger>
          <DropDrawerContent
            onOpenAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus() }}
            onCloseAutoFocus={(e) => e.preventDefault()}
          >
            <p className="mb-2 text-xs text-muted-foreground">{tCheckout('digital.emailHelp')}</p>
            <input
              ref={inputRef}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={values.customerEmail}
              onChange={(e) => setValues({ customerEmail: e.target.value })}
              placeholder={tCheckout('customer.emailPlaceholder')}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
            />
          </DropDrawerContent>
        </DropDrawer>
      }
    />
  )
}
