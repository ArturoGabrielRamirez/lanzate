"use client"

import {
  ArrowLeftRight,
  Banknote,
  BookMarked,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  HelpCircle,
  Layers,
  Package,
  Truck,
  UserRound,
  Wallet,
  X,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useHotkeys } from 'react-hotkeys-hook'

import { Button } from '@/features/global/components/button/button'
import {
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { Item } from '@/features/global/components/item/item'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type { CheckoutConfirmViewProps, CheckoutPaymentMethod } from '@/features/sales/types/checkout-form.types'
import type { PosCheckoutMode } from '@/features/sales/types/order-creation.types'
import { formatScheduledFor } from '@/features/sales/utils/scheduled-date'

const PAYMENT_METHOD_ICONS: Record<CheckoutPaymentMethod, React.ElementType> = {
  CASH: Banknote,
  CARD: CreditCard,
  TRANSFER: ArrowLeftRight,
  MERCADOPAGO: Wallet,
  OTHER: HelpCircle,
  ACCOUNT: UserRound,
}

const PAYMENT_METHOD_LABELS: Record<CheckoutPaymentMethod, string> = {
  CASH: 'Efectivo',
  CARD: 'Tarjeta',
  TRANSFER: 'Transferencia',
  MERCADOPAGO: 'MercadoPago',
  OTHER: 'Otro',
  ACCOUNT: 'Cuenta corriente',
}

const CHECKOUT_MODE_ICONS: Record<PosCheckoutMode, React.ElementType> = {
  PAID: CheckCircle2,
  UNPAID: Clock,
  RESERVED: BookMarked,
  PREORDER: CalendarDays,
  QUOTE: FileText,
}

export function CheckoutConfirmView({
  cartTotal,
  cartItems,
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
        .map((p) => `${PAYMENT_METHOD_LABELS[p.method] ?? p.method} $${parseFloat(p.amount).toFixed(2)}`)
        .join(' · ')
    : `${PAYMENT_METHOD_LABELS[values.payments[0]?.method ?? 'CASH']} · $${parseFloat(values.payments[0]?.amount ?? '0').toFixed(2)}`

  const fulfillmentLabel = values.scheduledFor
    ? formatScheduledFor(values.scheduledFor)
    : 'Inmediato'

  return (
    <>
      <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
        <DialogTitle>Confirmar venta</DialogTitle>
      </DialogHeader>

      <div className="px-3 md:px-6 py-5 flex flex-col gap-0.5">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground mb-3 px-1">
          Resumen
        </p>

        <Item
          size="sm"
          variant="ghost"
          hover="none"
          padding="sm"
          rounded="md"
          icon={<ModeIcon size={15} />}
          iconVariant="primary"
          layout="horizontal"
          label={tCheckout(`modes.${values.checkoutMode}.label`)}
          description={`${totalItems} ${totalItems === 1 ? 'artículo' : 'artículos'} · $${cartTotal.toFixed(2)}`}
        />

        <Item
          size="sm"
          variant="ghost"
          hover="none"
          padding="sm"
          rounded="md"
          icon={<PaymentIconComponent size={15} />}
          iconVariant="primary"
          layout="horizontal"
          label="Pago"
          description={paymentLabel}
        />

        <Item
          size="sm"
          variant="ghost"
          hover="none"
          padding="sm"
          rounded="md"
          icon={<FulfillmentIcon size={15} />}
          iconVariant="primary"
          layout="horizontal"
          label={values.fulfillmentType === 'DELIVERY' ? 'Envío' : 'Retiro'}
          description={fulfillmentLabel}
        />

        {displayName && (
          <Item
            size="sm"
            variant="ghost"
            hover="none"
            padding="sm"
            rounded="md"
            icon={<UserRound size={15} />}
            iconVariant="primary"
            layout="horizontal"
            label="Cliente"
            description={displayName}
          />
        )}

        {hasNotes && (
          <Item
            size="sm"
            variant="ghost"
            hover="none"
            padding="sm"
            rounded="md"
            icon={<FileText size={15} />}
            iconVariant="primary"
            layout="horizontal"
            label="Notas"
            description={
              values.notes.trim().length > 60
                ? values.notes.trim().slice(0, 60) + '…'
                : values.notes.trim()
            }
          />
        )}
      </div>

      <DialogFooter className="p-3 pt-0 lg:pb-4 lg:px-6 max-md:grid max-md:grid-cols-2">
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={onBack}
          startIcon={<X />}
          shortcutKey="Esc"
        >
          Editar
        </Button>
        <Button
          type="button"
          size="lg"
          onClick={onConfirm}
          disabled={isSubmitting}
          startIcon={<CheckCircle2 />}
          shortcutKey="↵"
        >
          {isSubmitting ? 'Procesando...' : 'Confirmar venta'}
        </Button>
      </DialogFooter>
    </>
  )
}
