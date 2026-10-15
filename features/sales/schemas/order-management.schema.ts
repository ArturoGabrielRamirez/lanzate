import * as yup from 'yup';

import { CHANGEABLE_PAYMENT_METHOD_VALUES, MANUAL_PAYMENT_METHOD_VALUES } from '@/features/sales/constants/payment-methods';

/**
 * Add Order Payment Schema
 *
 * Used in the order detail page to record manual payments.
 * Includes an optional `reference` field for transaction ID / MP payment ID.
 */
export const addOrderPaymentSchema = yup.object({
  amount: yup
    .number()
    .transform((value) => (isNaN(value) ? undefined : value))
    .positive('errors.positiveAmount')
    .required('errors.required'),
  method: yup
    .string()
    .oneOf([...MANUAL_PAYMENT_METHOD_VALUES])
    .required('errors.required'),
  notes: yup.string().optional(),
  reference: yup.string().trim().max(80, 'validation.orderPayment.reference.max').optional(),
});

/**
 * Refund Order Schema
 *
 * Used to record a partial or full refund for an order.
 * If itemsReturned is true, the items will be restocked.
 */
export const refundOrderSchema = yup.object({
  amount: yup
    .number()
    .transform((value) => (isNaN(value) ? undefined : value))
    .positive('errors.positiveAmount')
    .required('errors.required'),
  reason: yup.string().optional(),
  itemsReturned: yup.boolean().default(false),
});

/**
 * Dispatch Order Schema
 *
 * Used for DELIVERY orders to record tracking information.
 */
export const dispatchOrderSchema = yup.object({
  carrier: yup.string().required('errors.required'),
  trackingNumber: yup.string().required('errors.required'),
  notes: yup.string().optional(),
});

/**
 * Change Order Payment Method Schema
 *
 * Used in the change-payment-method dialog to select the new method.
 */
export const changeOrderPaymentMethodSchema = yup.object({
  method: yup
    .string()
    .oneOf([...CHANGEABLE_PAYMENT_METHOD_VALUES])
    .required('errors.required'),
});

/**
 * MP Refund Schema
 *
 * Used when processing an API refund via MercadoPago. Amount is fixed (full payment).
 */
export const mpRefundSchema = yup.object({
  reason: yup.string().optional(),
  itemsReturned: yup.boolean().default(true),
})

/**
 * Cancel Order Schema
 *
 * Used in the cancel order dialog to confirm cancellation with an optional
 * reason note and a required stock return mode selection.
 */
export const cancelOrderSchema = yup.object({
  reasonText: yup.string().trim().optional(),
  stockReturnMode: yup
    .string()
    .oneOf(['RESTOCK_ALL', 'NONE'])
    .required('errors.required'),
});
