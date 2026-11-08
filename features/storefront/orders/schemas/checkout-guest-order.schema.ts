/**
 * Checkout Guest Order Schema
 *
 * Yup validation schema for the guest checkout server action.
 * Extends the base storefront order schema with required customer info
 * and Argentine delivery address fields under fulfillment.address.
 *
 * Fulfillment types are restricted to PICKUP | DELIVERY (DIGITAL excluded
 * from the storefront guest flow).
 */

import * as yup from 'yup'

import { ORDER_VALIDATION_MESSAGES } from '@/features/sales/constants/messages'
import { CART_MAX_QUANTITY, STOREFRONT_MAX_ORDER_LINES } from '@/features/storefront/constants/cart.constants'

// ── Item sub-schema ───────────────────────────────────────────────────────────

const checkoutOrderItemSchema = yup.object({
  variantId: yup.string().required(),
  productId: yup.string().required(),
  // Same ceiling as the cart, now checked by the server too (sales-bajo-order-limits.md)
  quantity: yup.number().required().integer().min(1).max(CART_MAX_QUANTITY, ORDER_VALIDATION_MESSAGES.CART_QUANTITY_MAX),
  // What the buyer saw in the summary — compared by the server, never charged
  expectedUnitPrice: yup.number().min(0).optional(),
  expectedSaleEventIds: yup.array().of(yup.string().required()).optional(),
  // Legacy single-campaign form — carts built before D1
  expectedSaleEventId: yup.string().nullable().optional(),
})

// ── Argentine delivery address sub-schema ─────────────────────────────────────
// Required fields when fulfillment type is DELIVERY.

const checkoutDeliveryAddressSchema = yup.object({
  street: yup.string().max(255).required(),
  number: yup.string().max(50).required(),
  floor: yup.string().max(100).optional(),
  barrio: yup.string().max(100).optional(),
  entreCalles: yup.string().max(255).optional(),
  city: yup.string().max(100).required(),
  province: yup.string().max(100).required(),
  postalCode: yup.string().max(20).required(),
  deliveryNotes: yup.string().max(500).optional(),
})

// ── Fulfillment sub-schema ────────────────────────────────────────────────────

const checkoutGuestFulfillmentSchema = yup
  .object({
    type: yup
      .mixed<'PICKUP' | 'DELIVERY'>()
      .oneOf(['PICKUP', 'DELIVERY'], 'Fulfillment type must be PICKUP or DELIVERY')
      .required(),
    address: yup.mixed().when('type', {
      is: 'DELIVERY',
      then: () => checkoutDeliveryAddressSchema.required(),
      otherwise: (s) => s.optional(),
    }),
    deliveryNotes: yup.string().max(500).optional(),
    pickupNotes: yup.string().max(500).optional(),
  })
  .test(
    'delivery-requires-address',
    'Address is required for DELIVERY fulfillment',
    (value) => {
      if (!value) return false
      if (value.type === 'DELIVERY') return value.address != null
      return true
    }
  )

// ── Root schema ───────────────────────────────────────────────────────────────

export const checkoutGuestOrderSchema = yup.object({
  storeId: yup.string().required(),
  branchId: yup.string().required(),
  clientReferenceId: yup.string().uuid().optional(),
  customerName: yup.string().max(255).required(),
  customerEmail: yup.string().email().required(),
  customerPhone: yup.string().max(50).optional(),
  items: yup.array().of(checkoutOrderItemSchema).required().min(1).max(STOREFRONT_MAX_ORDER_LINES, ORDER_VALIDATION_MESSAGES.CART_ITEMS_MAX),
  fulfillment: checkoutGuestFulfillmentSchema.required(),
  // Total the buyer saw in the summary — compared by the server, never charged
  expectedTotal: yup.number().min(0).optional(),
  // Surcharge of the chosen method the buyer saw — compared by the server, never charged (M22)
  expectedSurchargeTotal: yup.number().min(0).optional(),

  // Payment method the buyer chose — its surcharge goes into the total (point 14)
  paymentMethodId: yup.string().required(),
})

export type CheckoutGuestOrderSchemaType = yup.InferType<typeof checkoutGuestOrderSchema>
