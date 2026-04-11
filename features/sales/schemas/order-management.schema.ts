import * as yup from 'yup';

/**
 * Add Order Payment Schema
 * 
 * Used in the order detail page to record manual payments.
 */
export const addOrderPaymentSchema = yup.object({
  amount: yup
    .number()
    .transform((value) => (isNaN(value) ? undefined : value))
    .positive('errors.positiveAmount')
    .required('errors.required'),
  method: yup
    .string()
    .oneOf(['CASH', 'CARD', 'TRANSFER', 'OTHER', 'ACCOUNT'])
    .required('errors.required'),
  notes: yup.string().optional(),
});

export type AddOrderPaymentFormValues = yup.InferType<typeof addOrderPaymentSchema>;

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

export type DispatchOrderFormValues = yup.InferType<typeof dispatchOrderSchema>;
