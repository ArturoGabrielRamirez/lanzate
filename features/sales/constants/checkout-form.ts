import type { PosCheckoutFormState } from '@/features/sales/types/checkout-form.types'

export const CHECKOUT_TOTAL_STEPS = 3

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
