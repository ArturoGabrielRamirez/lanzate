/**
 * Get MercadoPago Payment
 *
 * Fetches payment details from MercadoPago API.
 *
 * @param paymentId - The MercadoPago payment ID
 * @param accessToken - Optional override access token. Billing (subscription
 *   payments) omits this and gets the platform's own token. Storefront order
 *   payments (split payments — each store collects via its own connected
 *   account) pass the seller's decrypted token instead.
 * @returns The payment data from MercadoPago
 *
 * @example
 * const payment = await getMercadoPagoPayment('123456789');
 * console.log(payment.status); // 'approved'
 */

import { MercadoPagoConfig, Payment } from 'mercadopago';

import {
  BILLING_DEFAULT_CURRENCY,
  MP_RAW_DEFAULT_STATUS,
} from '@/features/billing/constants/mercadopago.constants';
import type { MPPaymentData } from '@/features/billing/types/billing';
import { getMercadoPagoConfig } from '@/features/billing/utils/mercadopagoConfig';

/** Subset of a MercadoPago payment (from `get` or `search`) the app reads. */
type MpPaymentLike = {
  id?: string | number;
  status?: string;
  status_detail?: string;
  transaction_amount?: number;
  transaction_amount_refunded?: number;
  refunds?: { id?: number | string; amount?: number; status?: string }[];
  currency_id?: string;
  date_approved?: string;
  external_reference?: string;
  collector_id?: string | number;
  payer?: { email?: string };
  metadata?: unknown;
};

/** Maps a MercadoPago payment (from `get` or `search`) to the fields the app reads. */
export function toMpPaymentData(response: MpPaymentLike, fallbackId: string | number = ''): MPPaymentData {
  return {
    id: response.id ?? fallbackId,
    status: response.status ?? MP_RAW_DEFAULT_STATUS,
    status_detail: response.status_detail ?? undefined,
    transaction_amount: response.transaction_amount ?? 0,
    transaction_amount_refunded: response.transaction_amount_refunded ?? 0,
    refunds: (response.refunds ?? []).map((r) => ({ id: r.id, amount: r.amount, status: r.status })),
    currency_id: response.currency_id ?? BILLING_DEFAULT_CURRENCY,
    date_approved: response.date_approved ?? undefined,
    external_reference: response.external_reference ?? undefined,
    collector_id: response.collector_id ?? undefined,
    payer: response.payer
      ? {
          email: response.payer.email ?? undefined,
        }
      : undefined,
    metadata: response.metadata as { preapproval_id?: string } | undefined,
  };
}

export async function getMercadoPagoPayment(paymentId: string, accessToken?: string): Promise<MPPaymentData> {
  const config = accessToken ? new MercadoPagoConfig({ accessToken }) : getMercadoPagoConfig();
  const paymentClient = new Payment(config);
  const response = await paymentClient.get({ id: paymentId });

  return toMpPaymentData(response as MpPaymentLike, paymentId);
}
