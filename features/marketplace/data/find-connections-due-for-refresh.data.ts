import { MP_TOKEN_REFRESH_WINDOW_DAYS } from '@/features/marketplace/constants/mercadopago-oauth.constants';
import { prisma } from '@/lib/prisma';

import type { StoreMercadoPagoConnection } from '@prisma/client';

/**
 * Finds every CONNECTED store whose token expires within the refresh
 * window (see MP_TOKEN_REFRESH_WINDOW_DAYS) — candidates for the daily
 * token-refresh cron.
 *
 * Excludes closed stores (`store.deletedAt`) as defense in depth: without
 * this, a store closed manually (before the disconnect-on-close fix, or if
 * that disconnect ever fails) would keep having its real MercadoPago OAuth
 * tokens refreshed forever, for a store nobody — including the owner — can
 * reach anymore (docs/account-store-branch-lifecycle.md §7, #15/#46).
 */
export async function findConnectionsDueForRefreshData(): Promise<StoreMercadoPagoConnection[]> {
  const threshold = new Date();
  threshold.setDate(threshold.getDate() + MP_TOKEN_REFRESH_WINDOW_DAYS);

  return prisma.storeMercadoPagoConnection.findMany({
    where: {
      status: 'CONNECTED',
      refreshTokenEncrypted: { not: null },
      tokenExpiresAt: { not: null, lte: threshold },
      store: { deletedAt: null },
    },
  });
}
