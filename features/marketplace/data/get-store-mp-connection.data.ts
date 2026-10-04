import { prisma } from '@/lib/prisma';

import type { StoreMercadoPagoConnection } from '@prisma/client';

export async function getStoreMpConnectionData(storeId: string): Promise<StoreMercadoPagoConnection | null> {
  return prisma.storeMercadoPagoConnection.findUnique({ where: { storeId } });
}
