import * as yup from 'yup'

export const getStorefrontPaymentMethodsSchema = yup.object({
  branchId: yup.string().required(),
})
