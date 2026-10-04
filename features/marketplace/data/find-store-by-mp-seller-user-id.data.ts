import { prisma } from '@/lib/prisma';

import type { StoreMercadoPagoConnection } from '@prisma/client';

/**
 * Resolves which store a MercadoPago order-payment webhook belongs to,
 * via the `user_id` query param MercadoPago appends to the notification
 * URL for marketplace apps (the seller's collector id). Used before we
 * can know which seller's token to use to fetch the payment detail.
 */
export async function findStoreByMpSellerUserIdData(
  mpSellerUserId: string
): Promise<StoreMercadoPagoConnection | null> {
  return prisma.storeMercadoPagoConnection.findFirst({
    where: { mpSellerUserId, status: 'CONNECTED' },
  });
}
