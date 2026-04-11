import type { CheckoutPaymentMethod } from '@/features/sales/types/checkout-form.types'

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
export type ManualPaymentMethod = typeof MANUAL_PAYMENT_METHOD_VALUES[number]
