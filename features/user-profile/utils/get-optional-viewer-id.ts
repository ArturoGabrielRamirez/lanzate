/**
 * Get Optional Viewer Id
 *
 * The database ID of whoever is looking at a public profile, taken from the session, or undefined for a
 * visitor without one (or when the session cannot be read). Public profile actions call it instead of
 * trusting an id sent by the browser.
 */

import { getUserBySupabaseId } from '@/features/auth/data';
import { getAuthUser } from '@/features/auth/utils';

export async function getOptionalViewerId(): Promise<string | undefined> {
  try {
    const authUser = await getAuthUser();
    if (authUser) return (await getUserBySupabaseId(authUser.id)).id;
  } catch {
    // No readable session: treated as a visitor
  }
  return undefined;
}
