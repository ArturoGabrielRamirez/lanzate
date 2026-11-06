import * as yup from 'yup'

export const getBuyerOrdersSchema = yup.object({
  storeId: yup.string().required(),
  page: yup.number().integer().min(1).default(1),
})
