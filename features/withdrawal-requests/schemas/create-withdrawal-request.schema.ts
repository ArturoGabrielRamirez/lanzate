import * as yup from 'yup'

import {
  MAX_WITHDRAWAL_COMMENT_LENGTH,
  MAX_WITHDRAWAL_NAME_LENGTH,
  MAX_WITHDRAWAL_ORDER_REFERENCE_LENGTH,
} from '@/features/withdrawal-requests/constants/withdrawal-request.constants'

/** Messages are next-intl keys, translated where the form shows them. */
export const createWithdrawalRequestSchema = yup.object({
  subdomain: yup.string().trim().required(),
  customerName: yup
    .string()
    .trim()
    .required('storefront.withdrawal.errors.nameRequired')
    .max(MAX_WITHDRAWAL_NAME_LENGTH, 'storefront.withdrawal.errors.nameTooLong'),
  customerEmail: yup
    .string()
    .trim()
    .lowercase()
    .required('storefront.withdrawal.errors.emailRequired')
    .email('storefront.withdrawal.errors.emailInvalid'),
  orderReference: yup
    .string()
    .trim()
    .max(MAX_WITHDRAWAL_ORDER_REFERENCE_LENGTH, 'storefront.withdrawal.errors.orderReferenceTooLong')
    .optional(),
  comment: yup
    .string()
    .trim()
    .max(MAX_WITHDRAWAL_COMMENT_LENGTH, 'storefront.withdrawal.errors.commentTooLong')
    .optional(),
})

/** The same fields without the store, which the page knows by itself. */
export const withdrawalRequestFormSchema = createWithdrawalRequestSchema.omit(['subdomain'])
