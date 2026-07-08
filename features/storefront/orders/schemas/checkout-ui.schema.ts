import * as yup from 'yup'

export const checkoutUiSchema = yup.object({
  customerName: yup.string().max(255).required(),
  customerEmail: yup.string().email().required(),
  customerPhone: yup.string().max(50).optional(),
  branchId: yup.string().required(),
  fulfillmentType: yup.mixed<'PICKUP' | 'DELIVERY'>().oneOf(['PICKUP', 'DELIVERY']).required(),
  street: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(255).required(),
    otherwise: (s) => s.optional(),
  }),
  number: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(50).required(),
    otherwise: (s) => s.optional(),
  }),
  floor: yup.string().max(100).optional(),
  barrio: yup.string().max(100).optional(),
  entreCalles: yup.string().max(255).optional(),
  city: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(100).required(),
    otherwise: (s) => s.optional(),
  }),
  province: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(100).required(),
    otherwise: (s) => s.optional(),
  }),
  postalCode: yup.string().when('fulfillmentType', {
    is: 'DELIVERY',
    then: (s) => s.max(20).required(),
    otherwise: (s) => s.optional(),
  }),
  deliveryNotes: yup.string().max(500).optional(),
})

export type CheckoutUiValues = yup.InferType<typeof checkoutUiSchema>
