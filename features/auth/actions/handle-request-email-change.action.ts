'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';

import { AUTH_SUCCESS_MESSAGES } from '@/features/auth/constants';
import {
  emailChangeSchema,
  type EmailChangeInput,
} from '@/features/auth/schemas/auth.schema';
import { requestEmailChangeService } from '@/features/auth/services';
import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

export async function handleRequestEmailChangeAction(input: EmailChangeInput) {
  return actionWrapper(async () => {
    const validatedData = await emailChangeSchema.validate(input);
    const { newEmail, currentPassword } = validatedData;

    const { authUser, dbUser } = await requireAuth();
    const supabase = await createClient();

    const headersList = await headers();
    const host = headersList.get('host') ?? 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const locale = await getLocale();
    const emailRedirectToBase = `${protocol}://${host}/${locale}/auth/email-confirmed`;

    await requestEmailChangeService({
      authUser,
      dbUser,
      newEmail,
      currentPassword,
      emailRedirectToBase,
      supabase,
    });

    revalidatePath('/profile/security/email');

    fireLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.EMAIL_CHANGE_REQUEST,
      entityType: ENTITY_TYPES.USER,
      entityId: dbUser.id,
    });

    return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_REQUEST, null);
  });
}
