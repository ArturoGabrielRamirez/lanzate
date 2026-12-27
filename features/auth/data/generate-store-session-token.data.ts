import type { GenerateStoreSessionTokenResult } from '@/features/auth/types/store-session.types';
import { supabaseAdmin } from '@/features/core';

/**
 * Asks Supabase for a one-time magic-link token for an account, without
 * sending any email (`generateLink` only returns the data; the mail is up to
 * the caller). Only the `hashed_token` is used, redeemed later with
 * `verifyOtp`. No `redirectTo`: the link itself is never opened.
 *
 * Non-throwing. Logs only `error.code` / `status`: never the token, the hash
 * or the email.
 */
export async function generateStoreSessionTokenData(
  email: string,
): Promise<GenerateStoreSessionTokenResult> {
  try {
    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });

    if (error) {
      console.error(
        `[store-session] generateLink failed code=${error.code ?? 'unknown'} status=${error.status ?? 'unknown'}`,
      );
      return { ok: false, reason: error.status === 429 ? 'rate_limited' : 'error' };
    }

    const hashedToken = data?.properties?.hashed_token;
    const userId = data?.user?.id;
    if (!hashedToken || !userId) {
      console.error('[store-session] generateLink returned no token or user');
      return { ok: false, reason: 'error' };
    }

    return { ok: true, hashedToken, userId };
  } catch {
    console.error('[store-session] generateLink threw');
    return { ok: false, reason: 'error' };
  }
}
