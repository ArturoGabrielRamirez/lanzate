import * as yup from 'yup'

export const storefrontOrderItemSchema = yup.object({
  variantId: yup.string().required(),
  productId: yup.string().required(),
  quantity: yup.number().required().integer().min(1),
})

export const storefrontFulfillmentSchema = yup
  .object({
    type: yup.mixed<'DELIVERY' | 'PICKUP' | 'DIGITAL'>().oneOf(['DELIVERY', 'PICKUP', 'DIGITAL']).required(),
    address: yup.mixed<Record<string, unknown>>().optional(),
    deliveryNotes: yup.string().max(500).optional(),
    pickupNotes: yup.string().max(500).optional(),
  })
  .test('fulfillment-type-fields', 'Invalid fulfillment fields', (value) => {
    if (!value) return false
    if (value.type === 'DELIVERY') return value.address != null
    return true
  })

export const createStorefrontOrderSchema = yup.object({
  storeId: yup.string().required(),
  branchId: yup.string().required(),
  items: yup.array().of(storefrontOrderItemSchema).required().min(1),
  fulfillment: storefrontFulfillmentSchema.required(),

  customerName: yup.string().max(255).optional(),
  customerEmail: yup.string().email().optional(),
  customerPhone: yup.string().max(50).optional(),

  clientReferenceId: yup.string().uuid().optional(),
})

export type CreateStorefrontOrderSchemaType = yup.InferType<
  typeof createStorefrontOrderSchema
>

