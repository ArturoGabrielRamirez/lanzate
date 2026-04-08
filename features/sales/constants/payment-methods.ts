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
