import { prisma } from '@/lib/prisma';

/**
 * Disconnects a store's MercadoPago connection: clears tokens and marks it
 * `DISCONNECTED`. The row itself is kept (not deleted) so `mpSellerUserId`
 * history and `disconnectedAt` stay auditable — a later reconnect just
 * upserts over it again.
 */
export async function clearStoreMpConnectionData(storeId: string): Promise<void> {
  await prisma.storeMercadoPagoConnection.updateMany({
    where: { storeId },
    data: {
      status: 'DISCONNECTED',
      mpSellerUserId: null,
      accessTokenEncrypted: null,
      refreshTokenEncrypted: null,
      tokenExpiresAt: null,
      publicKey: null,
      verificationStatus: null,
      disconnectedAt: new Date(),
    },
  });
}
