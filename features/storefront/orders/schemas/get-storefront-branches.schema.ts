import * as yup from 'yup'

export const getStorefrontBranchesSchema = yup.object({
  storeId: yup.string().required(),
  cartItems: yup
    .array()
    .of(
      yup.object({
        variantId: yup.string().required(),
        quantity: yup.number().required().integer().min(1),
      })
    )
    .required(),
})
