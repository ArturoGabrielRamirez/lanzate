import * as yup from 'yup'

export const getStorefrontMpPaymentLinkSchema = yup.object({
  orderId: yup.string().required(),
  subdomain: yup.string().required(),
})

export const confirmStorefrontMpReturnSchema = yup.object({
  orderId: yup.string().required(),
  subdomain: yup.string().required(),
  paymentId: yup.string().matches(/^\d+$/).required(),
})
