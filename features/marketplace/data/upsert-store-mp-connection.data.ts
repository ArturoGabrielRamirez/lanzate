import { prisma } from '@/lib/prisma';

import type { MpConnectionStatus, StoreMercadoPagoConnection } from '@prisma/client';

export interface UpsertStoreMpConnectionInput {
  storeId: string;
  status: MpConnectionStatus;
  mpSellerUserId?: string;
  accessTokenEncrypted?: string;
  refreshTokenEncrypted?: string | null;
  tokenExpiresAt?: Date | null;
  publicKey?: string | null;
  verificationStatus?: string | null;
  connectedAt?: Date;
}

export async function upsertStoreMpConnectionData(
  input: UpsertStoreMpConnectionInput
): Promise<StoreMercadoPagoConnection> {
  const { storeId, ...rest } = input;

  return prisma.storeMercadoPagoConnection.upsert({
    where: { storeId },
    create: { storeId, ...rest },
    update: rest,
  });
}
