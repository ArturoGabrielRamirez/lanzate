"use client"

import {
  FileText,
  HelpCircle,
  Layers,
  Package,
  Truck,
  UserRound,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useHotkeys } from 'react-hotkeys-hook'

import { ActionButton } from '@/features/global/components/button/action-button'
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { Item } from '@/features/global/components/item/item'
import { InlineShortcut } from '@/features/global/components/keyboard-shortcuts'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { CHECKOUT_MODE_ICONS, PAYMENT_METHOD_ICONS, PAYMENT_METHOD_LABEL } from '@/features/sales/constants'
import type { CheckoutConfirmViewProps } from '@/features/sales/types/checkout-form.types'
import { formatScheduledFor } from '@/features/sales/utils/scheduled-date'

export function CheckoutConfirmView({
  orderTotal,
  surchargeTotal,
  cartItems,
  pickupBranchName,
  isSubmitting,
  onConfirm,
  onBack,
}: CheckoutConfirmViewProps) {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values } = usePosCheckoutContext()

  useHotkeys('enter', (e) => {
    e.preventDefault()
    if (!isSubmitting) onConfirm()
  }, { enableOnFormTags: true }, [isSubmitting, onConfirm])

  const totalItems = cartItems.reduce((s, i) => s + i.quantity, 0)
  const ModeIcon = CHECKOUT_MODE_ICONS[values.checkoutMode]
  const isMultiPago = values.payments.length > 1
  const PaymentIconComponent = isMultiPago
    ? Layers
    : (PAYMENT_METHOD_ICONS[values.payments[0]?.method ?? 'CASH'] ?? HelpCircle)
  const FulfillmentIcon = values.fulfillmentType === 'DELIVERY' ? Truck : Package
  const displayName = values.customerName.trim() || values.customerPhone.trim() || null
  const hasNotes = values.notes.trim().length > 0

  const paymentLabel = isMultiPago
    ? values.payments
        .map((p) => `${p.customLabel ?? PAYMENT_METHOD_LABEL[p.method] ?? p.method} $${parseFloat(p.amount).toFixed(2)}`)
        .join(' · ')
    // A custom "Otro" method shows its own name (sales-bajo-custom-method-surcharge.md)
    : `${values.payments[0]?.customLabel ?? PAYMENT_METHOD_LABEL[values.payments[0]?.method ?? 'CASH']} · $${parseFloat(values.payments[0]?.amount ?? '0').toFixed(2)}`

  const whenLabel = values.scheduledFor
    ? formatScheduledFor(values.scheduledFor)
    : tCheckout('confirmView.immediate')
  const fulfillmentLabel = pickupBranchName && values.fulfillmentType !== 'DELIVERY'
    ? `${tCheckout('confirmView.pickupAt', { branch: pickupBranchName })} · ${whenLabel}`
    : whenLabel

  return (
    <>
      <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
        <DialogTitle>{tCheckout('title')}</DialogTitle>
        <DialogDescription>{tCheckout('confirmDescription')}</DialogDescription>
      </DialogHeader>

      {/* A line between items, as in the form */}
      <div className="px-3 md:px-6 py-5 flex flex-col [&>[data-slot=item]~[data-slot=item]]:border-t-border">
        <Typography as="p" variant="eyebrow" weight="medium" className="text-xs tracking-widest mb-3 px-1">
          {tCheckout('confirmView.summary')}
        </Typography>

        <Item
          size="sm"
          variant="plain"
          hover="none"
          padding="sm"
          rounded="control"
          icon={<ModeIcon size={15} />}
          iconVariant="primary"
          layout="horizontal"
          label={tCheckout(`modes.${values.checkoutMode}.label`)}
          description={`${totalItems} ${totalItems === 1 ? tCheckout('confirmView.itemSingular') : tCheckout('confirmView.itemPlural')} · $${(orderTotal + surchargeTotal).toFixed(2)}${surchargeTotal > 0 ? ` · ${tCheckout('surchargeIncluded', { amount: `$${surchargeTotal.toFixed(2)}` })}` : ''}`}
        />

        <Item
          size="sm"
          variant="plain"
          hover="none"
          padding="sm"
          rounded="control"
          icon={<PaymentIconComponent size={15} />}
          iconVariant="primary"
          layout="horizontal"
          label={tCheckout('steps.payment.label')}
          description={paymentLabel}
        />

        <Item
          size="sm"
          variant="plain"
          hover="none"
          padding="sm"
          rounded="control"
          icon={<FulfillmentIcon size={15} />}
          iconVariant="primary"
          layout="horizontal"
          label={values.fulfillmentType === 'DELIVERY' ? tCheckout('confirmView.delivery') : tCheckout('confirmView.pickup')}
          description={fulfillmentLabel}
        />

        {displayName && (
          <Item
            size="sm"
            variant="plain"
            hover="none"
            padding="sm"
            rounded="control"
            icon={<UserRound size={15} />}
            iconVariant="primary"
            layout="horizontal"
            label={tCheckout('confirmView.customer')}
            description={displayName}
          />
        )}

        {hasNotes && (
          <Item
            size="sm"
            variant="plain"
            hover="none"
            padding="sm"
            rounded="control"
            icon={<FileText size={15} />}
            iconVariant="primary"
            layout="horizontal"
            label={tCheckout('confirmView.notes')}
            description={
              values.notes.trim().length > 60
                ? values.notes.trim().slice(0, 60) + '…'
                : values.notes.trim()
            }
          />
        )}
      </div>

      <DialogFooter>
        {/* "Editar" goes back to the form (it is Back, not Cancel): outline with the arrow, still on Esc */}
        <ActionButton action="back" size="lg" onClick={onBack} data-footer-align="start">
          {tCheckout('confirmView.edit')}
          <InlineShortcut keys={['Esc']} />
        </ActionButton>
        <ActionButton action="confirm" size="lg" onClick={onConfirm} disabled={isSubmitting}>
          {isSubmitting ? tCheckout('confirmView.processing') : tCheckout('confirm')}
          <InlineShortcut keys={['↵']} />
        </ActionButton>
      </DialogFooter>
    </>
  )
}
