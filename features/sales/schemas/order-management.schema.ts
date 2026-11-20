import * as yup from 'yup';

import { ALL_PAYMENT_METHODS, CHANGEABLE_PAYMENT_METHOD_VALUES, MANUAL_PAYMENT_METHOD_VALUES } from '@/features/sales/constants/payment-methods';

/** One of `allowed`, or a custom method's key (anything that isn't a method name). */
function isManualOrCustomKey(value: string | undefined, allowed: readonly string[]): boolean {
  if (!value) return false;
  return allowed.includes(value) || !(ALL_PAYMENT_METHODS as readonly string[]).includes(value);
}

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
  // A payment-method key (paymentMethodKey): an in-person method, or a custom
  // "Otro" method's key — the dialog splits it before calling the action
  // (sales-bajo-custom-method-surcharge.md)
  method: yup
    .string()
    .required('errors.required')
    .test('manual-or-custom', 'errors.required', (value) => isManualOrCustomKey(value, MANUAL_PAYMENT_METHOD_VALUES)),
  notes: yup.string().optional(),
  reference: yup.string().trim().max(80, 'validation.orderPayment.reference.max').optional(),
});

/**
 * Refund Order Schema
 *
 * Used to record a partial or full refund for an order.
 * The picked lines travel apart from the form; returnToStock sends their units back to stock.
 */
export const refundOrderSchema = yup.object({
  amount: yup
    .number()
    .transform((value) => (isNaN(value) ? undefined : value))
    .positive('errors.positiveAmount')
    .required('errors.required'),
  reason: yup.string().optional(),
  // Picked units go back to stock (audit A1); the lines themselves live outside the form
  returnToStock: yup.boolean().default(true),
});

/**
 * Dispatch Order Schema
 *
 * Used for DELIVERY orders to record tracking information.
 */
/** "Reenviar link" (sales-digital-delivery-plan.md, fase 6) */
export const resendDigitalLinkSchema = yup.object({
  email: yup.string().trim().email('errors.order.digitalEmailInvalid').required('errors.order.digitalEmailInvalid'),
});

export const dispatchOrderSchema = yup.object({
  carrier: yup.string().required('errors.required'),
  trackingNumber: yup.string().required('errors.required'),
  notes: yup.string().optional(),
});

/**
 * Assign Refund Items Schema
 *
 * Marks which products came back for a refund made in the MercadoPago panel
 * (A1-MP, phase 3). The lines live outside the form, like the refund dialog.
 */
export const assignRefundItemsSchema = yup.object({
  returnToStock: yup.boolean().default(true),
})

/**
 * Change Order Payment Method Schema
 *
 * Used in the change-payment-method dialog to select the new method.
 */
export const changeOrderPaymentMethodSchema = yup.object({
  // A payment-method key, like addOrderPaymentSchema's
  method: yup
    .string()
    .required('errors.required')
    .test('changeable-or-custom', 'errors.required', (value) => isManualOrCustomKey(value, CHANGEABLE_PAYMENT_METHOD_VALUES)),
  // Mandatory (checked on the server) only when the payment belongs to an
  // already closed shift (cash registers §4.9): whether it applies depends on
  // server data the form doesn't have, so it's optional here.
  reason: yup.string().trim().max(500).optional(),
});

/**
 * The change-payment-method dialog for a payment of an already closed shift
 * (cash registers R6, §4.9): the same, with the reason mandatory. The server
 * checks it again (`ADJUSTMENT_REASON_REQUIRED`).
 */
export const changeOrderPaymentMethodWithReasonSchema = changeOrderPaymentMethodSchema.shape({
  reason: yup.string().trim().max(500, 'errors.cashRegisters.reasonTooLong').required('errors.required'),
});

/**
 * Void Order Payment Reason Schema
 *
 * Voiding a payment of an already closed shift (cash registers R6, §4.9): the
 * reason is mandatory, and the server checks it again. A payment without a
 * shift, or of an open one, is voided with a plain confirmation, as before.
 */
export const voidOrderPaymentReasonSchema = yup.object({
  reason: yup.string().trim().max(500, 'errors.cashRegisters.reasonTooLong').required('errors.required'),
});

/**
 * MP Refund Schema
 *
 * Used when processing an API refund via MercadoPago. Less than what's left of
 * the payment is a partial refund (A1-MP); the server checks the ceiling.
 */
export const mpRefundSchema = yup.object({
  amount: yup
    .number()
    .transform((value) => (isNaN(value) ? undefined : value))
    .positive('errors.positiveAmount')
    .required('errors.required'),
  reason: yup.string().optional(),
  returnToStock: yup.boolean().default(true),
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
  // Required only when there's money charged in person to decide on (the
  // "seña al cancelar" bajo) — enforced by disabling the confirm button
  // (CancelOrderDialog), not here: whether it applies depends on server data
  // the form doesn't have.
  depositDecision: yup.string().oneOf(['REFUND', 'KEEP']).optional(),
  depositKeptReason: yup.string().trim().optional(),
});

/**
 * Return To Store Schema ("Volvió al local", M29 resto)
 *
 * A delivery in transit or arriving goes back to waiting for a courier.
 * The reason is optional — it's just a note on the move.
 */
export const returnToStoreSchema = yup.object({
  reason: yup.string().trim().max(500).optional(),
});

/**
 * Undo Order Handover Schema ("Deshacer retiro/entrega", M29 resto)
 *
 * The reason is required: this undoes a pickup or delivery already marked
 * done, only for an owner or someone with a delicate-authority permission.
 */
export const undoOrderHandoverSchema = yup.object({
  reason: yup.string().trim().required('errors.required'),
});
