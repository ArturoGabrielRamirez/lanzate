/**
 * Get MercadoPago Payment
 *
 * Fetches payment details from MercadoPago API.
 *
 * @param paymentId - The MercadoPago payment ID
 * @returns The payment data from MercadoPago
 *
 * @example
 * const payment = await getMercadoPagoPayment('123456789');
 * console.log(payment.status); // 'approved'
 */

import { Payment } from 'mercadopago';

import {
  BILLING_DEFAULT_CURRENCY,
  MP_RAW_DEFAULT_STATUS,
} from '@/features/billing/constants/mercadopago.constants';
import type { MPPaymentData } from '@/features/billing/types/billing';
import { getMercadoPagoConfig } from '@/features/billing/utils/mercadopagoConfig';

export async function getMercadoPagoPayment(paymentId: string): Promise<MPPaymentData> {
  const paymentClient = new Payment(getMercadoPagoConfig());
  const response = await paymentClient.get({ id: paymentId });

  return {
    id: response.id ?? paymentId,
    status: response.status ?? MP_RAW_DEFAULT_STATUS,
    status_detail: response.status_detail ?? undefined,
    transaction_amount: response.transaction_amount ?? 0,
    currency_id: response.currency_id ?? BILLING_DEFAULT_CURRENCY,
    date_approved: response.date_approved ?? undefined,
    external_reference: response.external_reference ?? undefined,
    payer: response.payer
      ? {
          email: response.payer.email ?? undefined,
        }
      : undefined,
    metadata: response.metadata as { preapproval_id?: string } | undefined,
  };
}
