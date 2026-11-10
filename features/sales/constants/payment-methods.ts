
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

/**
 * Cuenta corriente (ACCOUNT) is paused: there is no list of customers a store
 * trusts with credit yet (Order.storeCustomerId is still a future FK), so it is
 * hidden from every screen and every server check rejects it, whatever
 * fiadoEnabled says. The code stays — set this to true to bring it back
 * (sales-full-audit-2026-10-28.md, M15). The storefront never offers it either
 * way: online it would also need a logged-in, approved customer.
 */
export const ACCOUNT_PAYMENT_AVAILABLE = false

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

/**
 * Payment methods available when changing the method of an existing payment (includes MERCADOPAGO, and ACCOUNT while ACCOUNT_PAYMENT_AVAILABLE).
 * A payment changed to Mercado Pago by hand can be changed again: only a real one is locked (isProviderBackedMpPayment).
 */
export const CHANGEABLE_PAYMENT_METHOD_VALUES = (['CASH', 'CARD', 'TRANSFER', 'OTHER', 'ACCOUNT', 'MERCADOPAGO'] as const)
  .filter((method) => method !== 'ACCOUNT' || ACCOUNT_PAYMENT_AVAILABLE)

/** Human-readable Spanish labels for each payment method (used in receipts/print). */
export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  CASH: 'Efectivo',
  CARD: 'Tarjeta',
  TRANSFER: 'Transferencia',
  MERCADOPAGO: 'Mercado Pago',
  ACCOUNT: 'Cuenta corriente',
  OTHER: 'Otro',
}
