'use server';

import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import * as yup from 'yup';

import { requireAuth } from '@/features/auth/utils';
import { DeletionCancelledEmail } from '@/features/global/components/email-templates/DeletionCancelledEmail';
import { sendEmail } from '@/features/global/services/email.service';
import {
  PROFILE_ERROR_MESSAGES,
  PROFILE_SUCCESS_MESSAGES,
} from '@/features/profile/constants';
import { cancelDeletionService } from '@/features/profile/services/deletion.service';
import type { CancelDeletionInput } from '@/features/profile/types/deletion.types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

// ── Validation schema ─────────────────────────────────────────────────────────

const cancelDeletionSchema = yup.object({
  reason: yup.string().optional(),
});

// ── Action ────────────────────────────────────────────────────────────────────

/**
 * Cancel Deletion Server Action
 *
 * Cancels a pending account deletion request.
 * No password re-entry is required — the user is already authenticated.
 *
 * Flow:
 * 1. Validate input with Yup (reason is optional)
 * 2. requireAuth() — get authUser + dbUser
 * 3. Read x-forwarded-for and user-agent from request headers
 * 4. Call cancelDeletionService (runs Prisma $transaction):
 *    - Clears all deletion fields on User
 *    - Sets isDeletionCancelled = true
 *    - Creates UserDeletionLog with action 'CANCEL'
 * 5. Revalidate /profile/danger
 * 6. Return success response
 *
 * @param input - Optional cancellation reason
 * @returns ServerResponse with cancellation timestamp or error
 *
 * @example
 * ```ts
 * const result = await cancelDeletionAction({ reason: 'Changed my mind.' });
 * const resultNoReason = await cancelDeletionAction({});
 * ```
 */
export async function cancelDeletionAction(input: CancelDeletionInput = {}) {
  return actionWrapper(async () => {
    // 1. Validate input
    const { reason } = await cancelDeletionSchema.validate(input);

    // 2. Authenticate
    const { authUser, dbUser } = await requireAuth(PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    // 3. Read network metadata from request headers
    const headersList = await headers();
    const ipAddress =
      headersList.get('x-forwarded-for') ??
      headersList.get('x-real-ip') ??
      '127.0.0.1';
    const userAgent = headersList.get('user-agent') ?? 'Unknown';

    // 4. Cancel deletion (atomic transaction)
    const result = await cancelDeletionService(dbUser.id, {
      reason,
      ipAddress,
      userAgent,
    });

    // 5. Revalidate + clear deletion_pending cookie
    revalidatePath('/profile/danger');

    const cookieStore = await cookies();
    cookieStore.delete('deletion_pending');

    // 6. Fire-and-forget notification email
    sendEmail({
      to: authUser.email!,
      subject: 'Eliminación de cuenta cancelada',
      react: DeletionCancelledEmail({ email: authUser.email! }),
    }).catch((e) => console.error('[cancelDeletionAction] Email error:', e));

    return formatSuccess(PROFILE_SUCCESS_MESSAGES.DELETION_CANCELLED, result);
  });
}
