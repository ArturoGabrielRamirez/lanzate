'use server';

import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import * as yup from 'yup';

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import { requireAuth, verifyOtpVerificationToken } from '@/features/auth/utils';
import { DeletionRequestedEmail } from '@/features/global/components/email-templates/DeletionRequestedEmail';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  MIN_DELETION_REASON_LENGTH,
  PROFILE_ERROR_MESSAGES,
  PROFILE_SUCCESS_MESSAGES,
  PROFILE_VALIDATION_MESSAGES,
} from '@/features/profile/constants';
import { DELETION_CONFIG } from '@/features/profile/constants/deletion.constants';
import { requestDeletionService } from '@/features/profile/services/deletion.service';
import type { RequestDeletionInput } from '@/features/profile/types/deletion.types';
import { createClient } from '@/lib/supabase/server';

// ── Validation schema ─────────────────────────────────────────────────────────

const requestDeletionSchema = yup.object({
  reason: yup
    .string()
    .min(MIN_DELETION_REASON_LENGTH, PROFILE_VALIDATION_MESSAGES.DELETION_REASON_MIN_LENGTH)
    .required(PROFILE_VALIDATION_MESSAGES.DELETION_REASON_REQUIRED),
  confirmValue: yup
    .string()
    .required(PROFILE_VALIDATION_MESSAGES.DELETION_CONFIRM_REQUIRED),
});

// ── Action ────────────────────────────────────────────────────────────────────

/**
 * Request Deletion Server Action
 *
 * Schedules the authenticated user's account for deletion.
 * Enforces an identity confirmation step that differs by auth type:
 *
 * Email/password users:
 *   `confirmValue` must be the correct current password, verified via
 *   Supabase signInWithPassword before any write occurs.
 *
 * OAuth-only users (no password set):
 *   The OTP verification step is owned by the modal (verifyOtpAction runs
 *   first, against the caller's own authenticated email). After success the
 *   modal passes the signed token it returned as `confirmValue`. The action
 *   verifies that token's signature, expiry, and embedded email (must match
 *   authUser.email) — not just that some string was passed — so that callers
 *   cannot bypass the OTP step with a known constant or a token proven
 *   against a different inbox.
 *
 * Flow:
 * 1. Validate input with Yup (reason min 10 chars, confirmValue required)
 * 2. requireAuth() — get authUser + dbUser
 * 3. Determine auth type from user_metadata.has_password / identities
 * 4. Email/password: reauthenticate via signInWithPassword
 *    OAuth-only : verify the signed OTP token in confirmValue against authUser.email
 * 5. Read x-forwarded-for and user-agent from request headers
 * 6. Call requestDeletionService (runs Prisma $transaction)
 * 7. Revalidate /profile/danger
 * 8. Return success response
 *
 * @param input - reason (≥ 10 chars) and confirmValue (password or signed OTP token)
 * @returns ServerResponse with deletion timestamps or error
 *
 * @example
 * ```ts
 * // Email/password user:
 * const result = await requestDeletionAction({
 *   reason: 'I no longer need this account.',
 *   confirmValue: 'MyCurrentPassword1'
 * });
 *
 * // OAuth-only user (after verifyOtpAction succeeds):
 * const result = await requestDeletionAction({
 *   reason: 'I no longer need this account.',
 *   confirmValue: verifyResult.payload.token
 * });
 * ```
 */
export async function requestDeletionAction(input: RequestDeletionInput) {
  return actionWrapper(async () => {
    // 1. Validate input
    const { reason, confirmValue } = await requestDeletionSchema.validate(input);

    // 2. Authenticate
    const { authUser, dbUser } = await requireAuth(PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    // 3. Determine auth type
    const hasPassword =
      authUser.user_metadata?.has_password === true ||
      (authUser.identities?.some((identity) => identity.provider === 'email') ?? false);

    if (hasPassword) {
      // 4a. Email/password path: verify the password before scheduling deletion
      const supabase = await createClient();
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: authUser.email!,
        password: confirmValue,
      });

      if (reauthError) {
        console.error('[requestDeletionAction] Password verification failed:', reauthError.message);
        throw new Error(PROFILE_ERROR_MESSAGES.DELETION_INVALID_PASSWORD);
      }
    } else {
      // 4b. OAuth-only path: the modal must have called verifyOtpAction first;
      //     confirmValue is the signed token it returned. Verifying it against
      //     authUser.email (not just checking it's well-formed) is what stops
      //     a hijacked session from proving ownership via an OTP sent to an
      //     inbox the attacker controls instead of the real account's email.
      if (!authUser.email || !verifyOtpVerificationToken(confirmValue, authUser.email)) {
        throw new Error(PROFILE_ERROR_MESSAGES.DELETION_OTP_NOT_VERIFIED);
      }
    }

    // 5. Read network metadata from request headers
    const headersList = await headers();
    const ipAddress =
      headersList.get('x-forwarded-for') ??
      headersList.get('x-real-ip') ??
      '127.0.0.1';
    const userAgent = headersList.get('user-agent') ?? 'Unknown';

    // 6. Schedule deletion (atomic transaction)
    const result = await requestDeletionService(dbUser.id, {
      reason,
      ipAddress,
      userAgent,
    });

    // 7. Revalidate + set deletion_pending cookie for proxy-level access gate
    revalidatePath('/profile/danger');

    const cookieStore = await cookies();
    cookieStore.set('deletion_pending', '1', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 31,
    });

    // 8. Fire-and-forget notification email
    //
    // timeZone: 'UTC' pinned explicitly (and labelled below) so this date
    // can never disagree with the one DeletionCountdown shows in the app —
    // deletionScheduledAt is itself anchored to a UTC cron window
    // (calculateScheduledDeletionDate), so UTC is the one timezone that's
    // always correct for it, unlike the browser's local zone (which is
    // whatever the current viewer happens to be in). Before this fix, this
    // ran server-side without timeZone (silently UTC) while the UI
    // formatted the same Date without timeZone too (silently the
    // browser's local zone) — the two could disagree by a full calendar
    // day for anyone ≥3h behind UTC (docs/account-store-branch-lifecycle.md
    // §7, #36).
    const scheduledDate = `${result.deletionScheduledAt.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })} (UTC)`;
    sendEmail({
      to: authUser.email!,
      subject: 'Solicitud de eliminación de cuenta recibida',
      react: DeletionRequestedEmail({
        email: authUser.email!,
        scheduledDate,
        gracePeriodDays: DELETION_CONFIG.GRACE_PERIOD_DAYS,
      }),
    }).catch((e) => console.error('[requestDeletionAction] Email error:', e));

    return formatSuccess(PROFILE_SUCCESS_MESSAGES.DELETION_REQUESTED, result);
  });
}
