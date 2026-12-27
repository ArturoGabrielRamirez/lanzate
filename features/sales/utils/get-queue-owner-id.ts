'use client'

import { resolveLocalOwnerId } from '@/features/offline/utils/resolve-local-owner-id'

/**
 * Get Queue Owner Id
 *
 * Supabase auth user id of the logged-in cashier, read locally (works without connection). Queued offline sales are
 * tagged with it and only synced while that same cashier is logged in. Null when there is no session.
 *
 * Delegates to `resolveLocalOwnerId`: `getSession` with a 3 s limit and, with an expired token and no way out, the
 * owner of the saved session when the session cookie is the same account (spec 4.7).
 */
export async function getQueueOwnerId(): Promise<string | null> {
  return resolveLocalOwnerId()
}
