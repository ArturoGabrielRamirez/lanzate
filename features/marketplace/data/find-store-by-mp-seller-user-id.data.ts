import { prisma } from '@/lib/prisma';

import type { StoreMercadoPagoConnection } from '@prisma/client';

/**
 * Resolves which store a MercadoPago order-payment webhook belongs to,
 * via the `user_id` query param MercadoPago appends to the notification
 * URL for marketplace apps (the seller's collector id). Used before we
 * can know which seller's token to use to fetch the payment detail.
 *
 * Excludes closed stores (`store.deletedAt`) as defense in depth, not just
 * belt-and-suspenders: `deleteStoreService` disconnects MercadoPago on
 * close, but this filter is what actually stops a closed store's real
 * access token from being decrypted and used against MercadoPago's API if
 * that disconnect ever fails, or for any store closed before that fix
 * shipped (docs/account-store-branch-lifecycle.md §7, #15/#46).
 */
export async function findStoreByMpSellerUserIdData(
  mpSellerUserId: string
): Promise<StoreMercadoPagoConnection | null> {
  return prisma.storeMercadoPagoConnection.findFirst({
    where: { mpSellerUserId, status: 'CONNECTED', store: { deletedAt: null } },
  });
}
