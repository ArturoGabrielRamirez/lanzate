import * as yup from 'yup'

export const getStorefrontOrderTrackingSchema = yup.object({
  orderId: yup.string().required(),
  subdomain: yup.string().required(),
})
