'use client'

import { createClient } from '@/lib/supabase/client'

/**
 * Get Queue Owner Id
 *
 * Supabase auth user id of the logged-in cashier, read from the local session
 * (works without connection). Queued offline sales are tagged with it and only
 * synced while that same cashier is logged in. Null when there is no session.
 */
export async function getQueueOwnerId(): Promise<string | null> {
  try {
    const { data } = await createClient().auth.getSession()
    return data.session?.user.id ?? null
  } catch {
    return null
  }
}
