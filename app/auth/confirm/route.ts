import { NextResponse } from 'next/server';

import { AUTH_RESET_PASSWORD_UPDATE_ROUTE } from '@/features/auth/constants/routes';
import { createClient } from '@/lib/supabase/server';

/**
 * Password-reset link handler.
 *
 * The reset email points here with `?locale=..&token_hash=..&type=recovery`. The hash is verified on
 * the server, which leaves the recovery session in cookies, and the user lands on the update page
 * with no token in the address bar. It works from any browser or device, unlike a link that needs
 * the session started in the same browser.
 *
 * It only handles `recovery` and always lands on the update page: the destination is not taken from
 * the URL, so it cannot be used to send people somewhere else.
 *
 * Landing query: `recovery=1` when the session is ready, `error=invalid|expired` otherwise.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const locale = url.searchParams.get('locale') === 'en' ? 'en' : 'es';

  const target = new URL(`/${locale}${AUTH_RESET_PASSWORD_UPDATE_ROUTE}`, url.origin);

  if (!tokenHash || type !== 'recovery') {
    target.searchParams.set('error', 'invalid');
    return NextResponse.redirect(target);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: tokenHash });

  if (error) {
    console.error('[auth/confirm] verifyOtp failed:', error.message);
    target.searchParams.set('error', 'expired');
  } else {
    target.searchParams.set('recovery', '1');
  }

  return NextResponse.redirect(target);
}
