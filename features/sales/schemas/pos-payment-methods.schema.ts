/**
 * POS Payment Methods Schema
 *
 * Validation for the checkout's payment-method lookup. It writes nothing.
 */

import * as yup from 'yup'

export const getPosPaymentMethodsSchema = yup.object({
  storeId: yup.string().required(),
  branchId: yup.string().required(),
})

export type GetPosPaymentMethodsInput = yup.InferType<typeof getPosPaymentMethodsSchema>
