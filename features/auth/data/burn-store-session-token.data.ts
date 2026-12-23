import { createClient } from '@supabase/supabase-js';

import { STORE_SESSION_OTP_TYPE } from '@/features/auth/constants/store-session.constants';
import { supabaseAdmin } from '@/features/core';

import type { EmailOtpType } from '@supabase/supabase-js';

/**
 * Redeems a `hashed_token` so it can no longer be used, then immediately
 * revokes the session that redeeming created. Used to burn a token that was
 * issued but must not be usable (state mismatch, wrong host, etc.).
 *
 * The redeem uses a throwaway anon-key client that does not persist anything
 * (never the request client: it would write cookies). The resulting session is
 * revoked with the service-role client, scope `local`, so the user's other
 * sessions are untouched.
 *
 * Non-throwing. Returns whether the redeem worked (the probe route needs it;
 * callers that only want to burn the token ignore it). If the token was
 * already used or expired, the redeem fails and there is nothing else to do.
 * Logs only `error.code` / `status`: never the token, the hash or the email.
 */
export async function burnStoreSessionTokenData(
  hashedToken: string,
  type: EmailOtpType = STORE_SESSION_OTP_TYPE,
): Promise<boolean> {
  try {
    const redeemClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const { data, error } = await redeemClient.auth.verifyOtp({
      token_hash: hashedToken,
      type,
    });

    if (error || !data.session) {
      if (error) {
        console.error(
          `[store-session] burn redeem failed code=${error.code ?? 'unknown'} status=${error.status ?? 'unknown'}`,
        );
      }
      return false;
    }

    const { error: signOutError } = await supabaseAdmin.auth.admin.signOut(
      data.session.access_token,
      'local',
    );
    if (signOutError) {
      console.error(
        `[store-session] burn signOut failed code=${signOutError.code ?? 'unknown'} status=${signOutError.status ?? 'unknown'}`,
      );
    }

    return true;
  } catch {
    console.error('[store-session] burn threw');
    return false;
  }
}
