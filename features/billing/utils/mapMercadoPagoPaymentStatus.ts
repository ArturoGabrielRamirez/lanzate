/**
 * Map MercadoPago Payment Status
 *
 * Maps MercadoPago payment status to our PaymentStatus enum.
 *
 * @param mpStatus - The status string from MercadoPago API
 * @returns The corresponding PaymentStatus enum value
 *
 * @example
 * mapMercadoPagoPaymentStatus('approved') // returns 'APPROVED'
 * mapMercadoPagoPaymentStatus('refunded') // returns 'REFUNDED'
 */

import { MP_DEFAULT_DB_STATUS, MP_PAYMENT_STATUS_MAP } from '@/features/billing/constants/mercadopago.constants';

import type { PaymentStatus } from '@prisma/client';


export function mapMercadoPagoPaymentStatus(mpStatus: string): PaymentStatus {
  return (MP_PAYMENT_STATUS_MAP[mpStatus] as PaymentStatus) || (MP_DEFAULT_DB_STATUS as PaymentStatus);
}
