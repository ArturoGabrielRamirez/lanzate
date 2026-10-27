/**
 * POS Cart Preview Schemas
 *
 * Validation for the cart preview and the search price lookup. Neither writes
 * anything; they only price what the POS screen shows.
 */

import * as yup from 'yup'

const CHECKOUT_MODES = ['PAID', 'UNPAID', 'RESERVED', 'PREORDER', 'QUOTE'] as const
const FULFILLMENT_TYPES = ['PICKUP', 'DELIVERY'] as const

export const previewPosCartSchema = yup.object({
  storeId: yup.string().required(),
  branchId: yup.string().required(),
  items: yup
    .array()
    .of(
      yup.object({
        variantId: yup.string().nullable().defined(),
        productId: yup.string().required(),
        quantity: yup.number().integer().min(1).required(),
        customUnitPrice: yup.number().min(0).optional(),
      }),
    )
    .required(),
  fulfillmentType: yup.mixed<(typeof FULFILLMENT_TYPES)[number]>().oneOf(FULFILLMENT_TYPES).required(),
  checkoutMode: yup.mixed<(typeof CHECKOUT_MODES)[number]>().oneOf(CHECKOUT_MODES).required(),
})

export const getPosVariantPricesSchema = yup.object({
  storeId: yup.string().required(),
  items: yup
    .array()
    .of(
      yup.object({
        variantId: yup.string().required(),
        productId: yup.string().required(),
      }),
    )
    .max(200)
    .required(),
})

export const getPosStockAvailabilitySchema = yup.object({
  storeId: yup.string().required(),
  branchId: yup.string().required(),
  variantIds: yup.array().of(yup.string().required()).max(200).required(),
})
