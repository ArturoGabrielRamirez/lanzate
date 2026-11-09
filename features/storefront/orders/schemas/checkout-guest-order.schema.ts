/**
 * Checkout Guest Order Schema
 *
 * The guest checkout validates with exactly the same rules as the signed-in
 * one, on purpose: a session never lets a buyer send something a guest
 * couldn't (sales-bajo-signed-in-checkout-schema.md). Pickup or delivery only,
 * the delivery address validated, name and email required.
 */

import {
  createStorefrontOrderSchema,
  type CreateStorefrontOrderSchemaType,
} from '@/features/storefront/orders/schemas/create-storefront-order.schema'

export const checkoutGuestOrderSchema = createStorefrontOrderSchema

export type CheckoutGuestOrderSchemaType = CreateStorefrontOrderSchemaType
