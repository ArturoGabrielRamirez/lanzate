/**
 * Cancel MercadoPago Preapproval
 *
 * Cancels a preapproval (subscription) in MercadoPago. A preapproval that
 * is already `cancelled` on MercadoPago's side returns normally — callers
 * can treat this as idempotent.
 *
 * @param preapprovalId - The MercadoPago preapproval ID
 *
 * @example
 * await cancelMercadoPagoPreapproval('abc123');
 */

import { PreApproval } from 'mercadopago';

import { getMercadoPagoConfig } from '@/features/billing/utils/mercadopagoConfig';

export async function cancelMercadoPagoPreapproval(preapprovalId: string): Promise<void> {
  const preapprovalClient = new PreApproval(getMercadoPagoConfig());
  await preapprovalClient.update({ id: preapprovalId, body: { status: 'cancelled' } });
}
