import * as yup from 'yup'

import { ORDER_VALIDATION_MESSAGES } from '@/features/sales/constants/messages'
import { CART_MAX_QUANTITY, STOREFRONT_MAX_ORDER_LINES } from '@/features/storefront/constants/cart.constants'

/**
 * Storefront Order Schema
 *
 * The only set of rules for an online order. Both storefront actions validate
 * with it — the signed-in one (createStorefrontOrderSchema) and the guest one
 * (checkoutGuestOrderSchema is the same object) — so a buyer with a session
 * can't send anything a guest couldn't (sales-bajo-signed-in-checkout-schema.md).
 *
 * Fulfillment is PICKUP or DELIVERY: the buyer never chooses DIGITAL. It's
 * optional because an all-digital cart has nothing to pick up or ship: the
 * server decides the fulfillments from each product and rejects a missing one
 * when there are physical lines (FULFILLMENT_TYPE_REQUIRED,
 * sales-digital-delivery-plan.md, fase 2).
 */

export const storefrontOrderItemSchema = yup.object({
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

// Argentine delivery address — required when the fulfillment is DELIVERY
export const storefrontDeliveryAddressSchema = yup.object({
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

export const storefrontFulfillmentSchema = yup
  .object({
    type: yup
      .mixed<'PICKUP' | 'DELIVERY'>()
      .oneOf(['PICKUP', 'DELIVERY'], ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID)
      .required(),
    address: yup.mixed().when('type', {
      is: 'DELIVERY',
      then: () => storefrontDeliveryAddressSchema.required(),
      otherwise: (s) => s.optional(),
    }),
    deliveryNotes: yup.string().max(500).optional(),
    pickupNotes: yup.string().max(500).optional(),
  })
  .default(undefined)
  .test('delivery-requires-address', 'Address is required for DELIVERY fulfillment', (value) => {
    if (!value) return true
    if (value.type === 'DELIVERY') return value.address != null
    return true
  })

export const createStorefrontOrderSchema = yup.object({
  storeId: yup.string().required(),
  branchId: yup.string().required(),
  items: yup.array().of(storefrontOrderItemSchema).required().min(1).max(STOREFRONT_MAX_ORDER_LINES, ORDER_VALIDATION_MESSAGES.CART_ITEMS_MAX),
  fulfillment: storefrontFulfillmentSchema.optional(),

  customerName: yup.string().max(255).required(),
  customerEmail: yup.string().email().required(),
  customerPhone: yup.string().max(50).optional(),

  clientReferenceId: yup.string().uuid().optional(),

  // Total the buyer saw in the summary — compared by the server, never charged
  expectedTotal: yup.number().min(0).optional(),
  // Surcharge of the chosen method the buyer saw — compared by the server, never charged (M22)
  expectedSurchargeTotal: yup.number().min(0).optional(),

  // Payment method the buyer chose — its surcharge goes into the total (point 14)
  paymentMethodId: yup.string().required(),
})

export type CreateStorefrontOrderSchemaType = yup.InferType<
  typeof createStorefrontOrderSchema
>
