import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Closes every session of this account except the one `supabase` is using.
 * Returns true when Supabase answered without error, false when it failed.
 * Never throws: the caller has already changed the password.
 */
export async function closeOtherSessionsService(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { error } = await supabase.auth.signOut({ scope: 'others' });
    if (error) {
      console.error('[closeOtherSessionsService] Could not close the other sessions');
      return false;
    }
    // signOut swallows some 401/403/404 (AuthApiError), so "no error" is not
    // proof: if our own session is gone, getUser() fails. Same client, same cookies.
    const { error: userError } = await supabase.auth.getUser();
    if (userError) {
      console.error('[closeOtherSessionsService] Could not close the other sessions');
      return false;
    }
    return true;
  } catch {
    console.error('[closeOtherSessionsService] Could not close the other sessions');
    return false;
  }
}
