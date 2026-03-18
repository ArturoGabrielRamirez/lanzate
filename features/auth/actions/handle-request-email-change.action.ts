'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import {
  createEmailChangeRequestData,
  findActiveEmailChangeRequestData,
} from '@/features/auth/data';
import {
  emailChangeSchema,
  type EmailChangeInput,
} from '@/features/auth/schemas/auth.schema';
import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';

/**
 * Request Email Change Server Action
 *
 * Allows an authenticated email/password user to request an email address change.
 * Reauthenticates with currentPassword, triggers Supabase dual-confirmation flow,
 * and creates a pending EmailChangeRequest record in the database.
 *
 * Flow:
 * 1. Validate input with emailChangeSchema (newEmail, currentPassword)
 * 2. Call requireAuth() to get the authenticated user
 * 3. Reauthenticate: verify currentPassword via signInWithPassword
 * 4. Check newEmail differs from current email
 * 5. Check no active EmailChangeRequest already exists
 * 6. Trigger Supabase email change via updateUser({ email: newEmail }, { emailRedirectTo })
 * 7. Create EmailChangeRequest record (expires in 1 hour)
 * 8. Fire-and-forget: log EMAIL_CHANGE_REQUEST activity
 * 9. Revalidate /profile/security/email path
 * 10. Return success response
 *
 * Security Note:
 * - Reauthentication ensures the current password is known before changing the email
 * - requireAuth() validates the session and retrieves the database user
 *
 * @param input - Email change form data (newEmail, currentPassword)
 * @returns ServerResponse indicating success or error
 *
 * @example
 * ```tsx
 * const result = await handleRequestEmailChangeAction({
 *   newEmail: 'newemail@example.com',
 *   currentPassword: 'MyPassword123',
 * });
 *
 * if (!result.hasError) {
 *   // Email change request submitted successfully
 * }
 * ```
 */
export async function handleRequestEmailChangeAction(input: EmailChangeInput) {
  return actionWrapper(async () => {
    const validatedData = await emailChangeSchema.validate(input);

    const { newEmail, currentPassword } = validatedData;

    const { authUser, dbUser } = await requireAuth();

    const supabase = await createClient();

    // Reauthenticate to verify the user knows their current password
    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: authUser.email!,
      password: currentPassword,
    });

    if (reauthError) {
      console.error('[handleRequestEmailChangeAction] Reauthentication error:', reauthError);
      throw new Error(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
    }

    // Reject if the new email matches the current email
    if (newEmail === authUser.email) {
      throw new Error(AUTH_ERROR_MESSAGES.SAME_EMAIL);
    }

    // Reject if there is already an active email change request
    const existingRequest = await findActiveEmailChangeRequestData(dbUser.id);

    if (existingRequest) {
      throw new Error(AUTH_ERROR_MESSAGES.EMAIL_CHANGE_ALREADY_PENDING);
    }

    // Derive app origin from request headers (works in dev and prod without env vars)
    const headersList = await headers();
    const host = headersList.get('host') ?? 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const appUrl = `${protocol}://${host}`;
    const locale = await getLocale();

    // Persist the pending request first to get its ID for the redirect URL
    const newRequest = await createEmailChangeRequestData({
      userId: dbUser.id,
      oldEmail: authUser.email!,
      newEmail,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    // Trigger Supabase dual-confirmation email change flow.
    // Include requestId so the confirmation page can mark oldEmailConfirmed
    // via an unauthenticated API endpoint (no session available in that tab).
    const { error: updateError } = await supabase.auth.updateUser(
      { email: newEmail },
      { emailRedirectTo: `${appUrl}/${locale}/auth/email-confirmed?requestId=${newRequest.id}` }
    );

    if (updateError) {
      console.error('[handleRequestEmailChangeAction] Supabase updateUser error:', updateError);
      // Roll back the DB record since Supabase failed
      await prisma.emailChangeRequest.delete({ where: { id: newRequest.id } });

      if (updateError.status === 429) {
        throw new Error(AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED);
      }

      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    // Fire-and-forget: log email change request activity — never block response
    try {
      void insertActivityLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.EMAIL_CHANGE_REQUEST,
        entityType: ENTITY_TYPES.USER,
        entityId: dbUser.id,
      });
    } catch (e) {
      console.error('[handleRequestEmailChangeAction] Log error:', e);
    }

    revalidatePath('/profile/security/email');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_REQUEST, null);
  });
}
