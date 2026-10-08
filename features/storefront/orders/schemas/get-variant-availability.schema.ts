import * as yup from 'yup'

export const getVariantAvailabilitySchema = yup.object({
  variantId: yup.string().required(),
  branchId: yup.string().required(),
})
