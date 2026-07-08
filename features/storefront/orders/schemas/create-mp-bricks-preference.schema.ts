import * as yup from 'yup'

export const createMpBricksPreferenceSchema = yup.object({
  orderId: yup.string().required(),
})
