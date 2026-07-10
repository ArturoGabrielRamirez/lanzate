import * as yup from 'yup'

export const getBuyerOrdersSchema = yup.object({
  userId: yup.string().required(),
  storeId: yup.string().required(),
  page: yup.number().integer().min(1).default(1),
})
