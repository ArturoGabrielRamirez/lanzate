/**
 * Which Mercado Pago payments are "real" (sales-bajo-mp-payment-change.md).
 *
 * A Mercado Pago payment typed in by hand — changed to Mercado Pago in the
 * order detail, an alias transfer confirmed without a number (Q1.a), or an
 * offline POS payment that couldn't be verified — has no MP payment number
 * and no MP charge behind it: for the system it is like a transfer. Shared by
 * the server and the screens so both decide the same way.
 */

interface MpPaymentFields {
  method: string
  mpPaymentId?: string | null
  mpExternalReference?: string | null
  mpPreferenceId?: string | null
}

/**
 * The payment came in through Mercado Pago (it has a payment number) or is
 * tied to an MP charge that can still get a notification (a link or QR
 * reference). Its method can't be changed and it can't be voided: it goes
 * back through a refund.
 */
export function isProviderBackedMpPayment(payment: MpPaymentFields): boolean {
  return payment.method === 'MERCADOPAGO' && !!(payment.mpPaymentId || payment.mpExternalReference || payment.mpPreferenceId)
}

/**
 * The payment can be given back through the Mercado Pago API: it needs the
 * payment number. Any other payment, a hand-typed Mercado Pago one included,
 * is given back by hand (same rule as the refund dialog).
 */
export function isMpApiRefundablePayment(payment: Pick<MpPaymentFields, 'method' | 'mpPaymentId'>): boolean {
  return payment.method === 'MERCADOPAGO' && !!payment.mpPaymentId
}
