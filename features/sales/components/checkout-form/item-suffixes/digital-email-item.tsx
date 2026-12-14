"use client"

import { Mail } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { InputField } from '@/features/global/components/form'
import { Item } from '@/features/global/components/item/item'
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { FocusFirstField } from '@/features/sales/components/checkout-form/item-suffixes/focus-first-field'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { isValidEmail } from '@/features/sales/utils/is-valid-email'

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

  const email = values.customerEmail.trim()
  const valid = isValidEmail(email)

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="control"
      iconVariant={valid ? 'primary' : 'warning'}
      icon={<Mail size={16} />}
      className='py-1 px-1.5'
      layout="horizontal"
      label={tCheckout('digital.emailLabel')}
      description={valid ? email : email ? tCheckout('digital.emailInvalid') : tCheckout('digital.emailMissing')}
      interactive={isMobile}
      onClick={isMobile ? () => setOpen(true) : undefined}
      suffix={
        <PopoverDrawer
          trigger={<SummaryEditButton aria-label={tCheckout('digital.emailLabel')} />}
          title={tCheckout('digital.emailLabel')}
          description={tCheckout('digital.emailHelp')}
          contentClassName="w-72"
          portal={false}
          open={open}
          onOpenChange={setOpen}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <FocusFirstField>
            <InputField
              type="email"
              inputMode="email"
              label={tCheckout('customer.email')}
              placeholder={tCheckout('customer.emailPlaceholder')}
              value={values.customerEmail}
              onChange={(e) => setValues({ customerEmail: e.target.value })}
            />
          </FocusFirstField>
        </PopoverDrawer>
      }
    />
  )
}
