import { MP_TOKEN_REFRESH_WINDOW_DAYS } from '@/features/marketplace/constants/mercadopago-oauth.constants';
import { prisma } from '@/lib/prisma';

import type { StoreMercadoPagoConnection } from '@prisma/client';

/**
 * Finds every CONNECTED store whose token expires within the refresh
 * window (see MP_TOKEN_REFRESH_WINDOW_DAYS) — candidates for the daily
 * token-refresh cron.
 */
export async function findConnectionsDueForRefreshData(): Promise<StoreMercadoPagoConnection[]> {
  const threshold = new Date();
  threshold.setDate(threshold.getDate() + MP_TOKEN_REFRESH_WINDOW_DAYS);

  return prisma.storeMercadoPagoConnection.findMany({
    where: {
      status: 'CONNECTED',
      refreshTokenEncrypted: { not: null },
      tokenExpiresAt: { not: null, lte: threshold },
    },
  });
}
