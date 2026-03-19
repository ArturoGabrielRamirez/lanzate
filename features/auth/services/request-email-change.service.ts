import type { User } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import {
  createEmailChangeRequestData,
  findActiveEmailChangeRequestData,
} from '@/features/auth/data';
import { EMAIL_CHANGE_EXPIRY_MS } from '@/features/auth/constants/email-change.constants';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { prisma } from '@/lib/prisma';

interface RequestEmailChangeParams {
  authUser: User;
  dbUser: { id: string };
  newEmail: string;
  currentPassword: string;
  /** Base URL without requestId — the service appends ?requestId after creating the record. */
  emailRedirectToBase: string;
  supabase: SupabaseClient;
}

/**
 * Request Email Change Service
 *
 * Handles the business logic for initiating an email change:
 * reauthentication, guards, Supabase trigger, DB record creation,
 * and activity logging.
 *
 * Throws with an AUTH_ERROR_MESSAGES key on any failure.
 * The calling action handles validation, requireAuth, and revalidation.
 */
export async function requestEmailChangeService({
  authUser,
  dbUser,
  newEmail,
  currentPassword,
  emailRedirectToBase,
  supabase,
}: RequestEmailChangeParams): Promise<void> {
  // Reauthenticate to verify the user knows their current password
  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: authUser.email!,
    password: currentPassword,
  });

  if (reauthError) {
    console.error('[requestEmailChangeService] Reauthentication error:', reauthError);
    throw new Error(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
  }

  if (newEmail === authUser.email) {
    throw new Error(AUTH_ERROR_MESSAGES.SAME_EMAIL);
  }

  const existingRequest = await findActiveEmailChangeRequestData(dbUser.id);
  if (existingRequest) {
    throw new Error(AUTH_ERROR_MESSAGES.EMAIL_CHANGE_ALREADY_PENDING);
  }

  // Create the DB record first to get its ID for the redirect URL
  const newRequest = await createEmailChangeRequestData({
    userId: dbUser.id,
    oldEmail: authUser.email!,
    newEmail,
    expiresAt: new Date(Date.now() + EMAIL_CHANGE_EXPIRY_MS),
  });

  // Trigger Supabase dual-confirmation email change flow
  const { error: updateError } = await supabase.auth.updateUser(
    { email: newEmail },
    { emailRedirectTo: `${emailRedirectToBase}?requestId=${newRequest.id}` },
  );

  if (updateError) {
    console.error('[requestEmailChangeService] Supabase updateUser error:', updateError);
    // Roll back the DB record since Supabase failed
    await prisma.emailChangeRequest.delete({ where: { id: newRequest.id } });

    if (updateError.status === 429) {
      throw new Error(AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED);
    }

    throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
  }

  insertActivityLog({
    userId: dbUser.id,
    action: ACTIVITY_ACTIONS.EMAIL_CHANGE_REQUEST,
    entityType: ENTITY_TYPES.USER,
    entityId: dbUser.id,
  }).catch((e) => console.error('[requestEmailChangeService] Log error:', e));
}
