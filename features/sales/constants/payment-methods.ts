
import { ArrowLeftRight, Banknote, CreditCard, HelpCircle, UserRound, Wallet } from 'lucide-react'

import type { CheckoutPaymentMethod } from '@/features/sales/types/checkout-form.types'

import type { ElementType } from 'react'

export const PAYMENT_METHOD_ICONS: Record<CheckoutPaymentMethod, ElementType> = {
  CASH: Banknote,
  CARD: CreditCard,
  TRANSFER: ArrowLeftRight,
  MERCADOPAGO: Wallet,
  OTHER: HelpCircle,
  ACCOUNT: UserRound,
}

/** All six OrderPaymentMethod values — used as the fallback when no branch config exists. */
export const ALL_PAYMENT_METHODS: CheckoutPaymentMethod[] = [
    'CASH',
    'CARD',
    'TRANSFER',
    'MERCADOPAGO',
    'OTHER',
    'ACCOUNT',
]

/** Manual payment methods available in the order detail (excludes MercadoPago and ACCOUNT). */
export const MANUAL_PAYMENT_METHOD_VALUES = ['CASH', 'CARD', 'TRANSFER', 'OTHER'] as const

/** Payment methods available when changing the method of an existing payment (includes ACCOUNT and MERCADOPAGO). */
export const CHANGEABLE_PAYMENT_METHOD_VALUES = ['CASH', 'CARD', 'TRANSFER', 'OTHER', 'ACCOUNT', 'MERCADOPAGO'] as const

/** Human-readable Spanish labels for each payment method (used in receipts/print). */
export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  CASH: 'Efectivo',
  CARD: 'Tarjeta',
  TRANSFER: 'Transferencia',
  MERCADOPAGO: 'Mercado Pago',
  ACCOUNT: 'Cuenta corriente',
  OTHER: 'Otro',
}
