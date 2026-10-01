/**
 * Disconnect MercadoPago Service
 *
 * Clears a store's stored MercadoPago OAuth tokens and marks the
 * connection DISCONNECTED. MercadoPago's Node SDK has no programmatic
 * "revoke" endpoint — sellers can revoke the grant themselves from their
 * own MercadoPago account's connected-apps settings. What we control is
 * our side: stop using the token and delete it from the DB.
 *
 * Reused by the account-deletion force-close cron (see
 * force-close-abandoned-stores.service.ts) — not just the owner-facing
 * disconnect action — so it takes a bare storeId with no auth/ownership
 * check of its own; callers are responsible for that.
 */

import { clearStoreMpConnectionData } from '@/features/marketplace/data/clear-store-mp-connection.data'

export async function disconnectMercadoPagoService(storeId: string): Promise<void> {
  await clearStoreMpConnectionData(storeId)
}
