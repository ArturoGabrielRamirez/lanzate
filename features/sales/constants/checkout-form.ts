import type { CheckoutPaymentMethod } from '@/features/sales/types/checkout-form.types'
import type { PosCheckoutFormState } from '@/features/sales/types/checkout-form.types'

export const CHECKOUT_TOTAL_STEPS = 1

export const PAYMENT_METHODS: CheckoutPaymentMethod[] = ['CASH', 'CARD', 'TRANSFER', 'OTHER', 'ACCOUNT']
export const MODES_WITHOUT_PAYMENT = ['UNPAID', 'QUOTE'] as const
export const MODES_ALLOW_PARTIAL = ['RESERVED', 'PREORDER'] as const
export const BAR_SEGMENTS = 14

export const CHECKOUT_INITIAL_VALUES: PosCheckoutFormState = {
  // Step 1 — Orden
  checkoutMode: 'PAID',
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  notes: '',
  quoteExpiresAt: '',

  // Step 2 — Pago
  // Initialized dynamically by CheckoutPaymentStep based on cart total
  payments: [],

  // Step 3 — Entrega
  fulfillmentType: 'PICKUP',
  scheduledFor: '',
  pickupBranchId: '',
  deliveryAddress: {
    street: '',
    city: '',
    state: '',
    zipCode: '',
    country: '',
    notes: '',
  },
}
