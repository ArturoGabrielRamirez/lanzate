/**
 * Ensure DB User Service
 *
 * Resolves the `users` row for an already-authenticated Supabase user,
 * self-healing (creating it) if it doesn't exist yet — and, if that
 * self-heal itself fails, signing the session out before propagating the
 * error.
 *
 * Why this exists: `users` rows are created lazily (see
 * app/auth/callback/route.ts), not synchronously at signup — an unconfirmed
 * signup never reserves the row. That means any action that can leave a
 * Supabase session active (signUp if email confirmation is ever disabled,
 * signInWithPassword, a password-reset recovery session) can end up with a
 * session whose `supabaseId` has no matching `users` row. `proxy.ts`'s
 * "authenticated" check is session-only — it never looks at the DB, by
 * design, for performance (see features/auth/utils/supabaseProxy.ts) — so a
 * lingering session with no `users` row bounces that person between
 * `/login` and `/dashboard` forever (proxy sends them away from `/login`
 * because they're "authenticated"; requireAuth() in the private layout
 * sends them back because there's no dbUser) and crashes any page that
 * calls getUserBySupabaseId without its own try/catch (e.g. the
 * invite-acceptance page, app/[locale]/(public)/invite/[token]/page.tsx).
 *
 * A session must never outlive a failed resolution of this row — that's
 * the one invariant every caller gets for free by routing through here
 * instead of calling getUserBySupabaseId directly.
 *
 * @param supabase - The SAME client instance the caller already has open
 *   for this request — signOut() has to run on it to actually clear the
 *   session cookies being written to this response.
 * @param authUser - The Supabase Auth user to resolve/create a row for.
 * @param options.displayName - Only OAuth providers supply this (from
 *   provider metadata) — password-based callers omit it.
 * @returns The existing or newly-created `users` row.
 * @throws Whatever error self-heal creation failed with, AFTER signing out.
 */
import { getUserBySupabaseId } from '@/features/auth/data';
import { createUserService } from '@/features/auth/services/create-user.service';
import { normalizeEmail } from '@/features/auth/utils/normalizeEmail';
import { WelcomeEmail } from '@/features/global/components/email-templates';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { sendEmail } from '@/features/global/services/email.service';
import { fireLog } from '@/features/global/utils/fire-log';

import type { SupabaseClient } from '@supabase/supabase-js';

export async function ensureDbUserService(
  supabase: SupabaseClient,
  authUser: { id: string; email?: string | null },
  options?: { displayName?: string | null; signupIpAddress?: string | null; signupUserAgent?: string | null },
) {
  try {
    return await getUserBySupabaseId(authUser.id);
  } catch {
    try {
      // Normalized here, at the one choke point every caller goes through —
      // the password paths already hand in an email normalized by Yup's
      // emailField before it ever reaches Supabase, so this is a no-op for
      // them, but the OAuth callback hands in the provider's email as-is
      // (docs/account-store-branch-lifecycle.md §7, hallazgo 8: a provider
      // that preserves case would otherwise store a `users.email` the rest
      // of the app's case-sensitive lookups can't match against).
      const newDbUser = await createUserService({
        email: normalizeEmail(authUser.email!),
        supabaseId: authUser.id,
        displayName: options?.displayName,
        signupIpAddress: options?.signupIpAddress,
        signupUserAgent: options?.signupUserAgent,
      });

      // Mirror the same side effects handleSignupAction/the OAuth callback's
      // creation branch fire for a brand-new account — self-heal IS a
      // first-time signup, just arriving through a different door.
      sendEmail({
        to: newDbUser.email,
        subject: '¡Bienvenido a Lanzate!',
        react: WelcomeEmail({ email: newDbUser.email }),
      }).catch((e) => console.error('[ensureDbUserService] Welcome email error:', e));

      fireLog({
        userId: newDbUser.id,
        action: ACTIVITY_ACTIONS.USER_SIGNUP,
        entityType: ENTITY_TYPES.USER,
        entityId: newDbUser.id,
      });

      return newDbUser;
    } catch (createError) {
      // Before giving up: a concurrent request for this same person (two
      // tabs/devices racing their first-ever login or confirmation) may
      // have created the row a moment ago — createUserService only
      // retries on a `username` collision, so the loser of that race hits
      // a raw unique-constraint error here (on `email` or `supabaseId`,
      // not `username`) that looks identical to a genuine failure. Check
      // once more before signing out, so the loser doesn't get bounced out
      // of an account that now genuinely exists.
      try {
        return await getUserBySupabaseId(authUser.id);
      } catch {
        // Confirmed not a race — really couldn't resolve or create it.
      }

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        console.error('[ensureDbUserService] Error signing out after failed self-heal:', signOutError);
      }
      throw createError;
    }
  }
}
