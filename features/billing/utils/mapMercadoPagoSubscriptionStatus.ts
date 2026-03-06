/**
 * Map MercadoPago Subscription Status
 *
 * Maps MercadoPago subscription status to our SubscriptionStatus enum.
 *
 * @param mpStatus - The status string from MercadoPago API
 * @returns The corresponding SubscriptionStatus value
 *
 * @example
 * mapMercadoPagoSubscriptionStatus('authorized') // returns 'AUTHORIZED'
 * mapMercadoPagoSubscriptionStatus('cancelled') // returns 'CANCELLED'
 */

import { MP_DEFAULT_DB_STATUS, MP_SUBSCRIPTION_STATUS_MAP } from '@/features/billing/constants/mercadopago.constants';

import type { SubscriptionStatus } from '@prisma/client';


export function mapMercadoPagoSubscriptionStatus(mpStatus: string): SubscriptionStatus {
  return (MP_SUBSCRIPTION_STATUS_MAP[mpStatus] as SubscriptionStatus) || (MP_DEFAULT_DB_STATUS as SubscriptionStatus);
}
