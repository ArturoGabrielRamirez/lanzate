'use server';

import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { StoreCreatedEmail } from '@/features/global/components/email-templates';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES, STORE_SUCCESS_MESSAGES, STORES_REVALIDATE_DASHBOARD_PATH, STORES_REVALIDATE_PATH } from '@/features/stores/constants';
import { createStoreMultiStepSchema } from '@/features/stores/schemas/schemaFactory';
import { createStoreService } from '@/features/stores/services';
import { redirect } from '@/i18n/navigation';

import type { Store } from '@prisma/client';

/**
 * Create Store Server Action
 *
 * Handles store creation with account-type-based limits and multi-step data.
 * Creates a store and its initial main branch for the authenticated user.
 *
 * Flow:
 * 1. Get current authenticated user from Supabase
 * 2. Fetch database user record by Supabase ID
 * 3. Validate input data with createStoreMultiStepSchema
 * 4. Call createStoreService (enforces account limits and creates initial branch)
 * 5. Fire-and-forget: send StoreCreatedEmail
 * 6. Fire-and-forget: log STORE_CREATED activity
 * 7. Revalidate dashboard and stores paths
 * 8. Redirect to the new store page
 *
 * @param data - JSON data containing store and initial branch fields
 * @returns ServerResponse with created store or error
 */
export async function createStoreAction(data: Record<string, unknown>) {
  let storeSubdomain: string | undefined;
  let locale: string | undefined;

  const result = await actionWrapper<Store>(async () => {
    locale = await getLocale();

    const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validatedData = await createStoreMultiStepSchema().validate(data, {
      abortEarly: false,
      stripUnknown: true,
    });

    const store = await createStoreService(validatedData, dbUser.id);

    // Fire-and-forget: send store created email — never block the main response
    try {
      void sendEmail({
        to: dbUser.email,
        subject: `¡Tu tienda ${store.name} fue creada!`,
        react: StoreCreatedEmail({ email: dbUser.email, storeName: store.name }),
      });
    } catch (e) {
      console.error('[createStoreAction] Email send error:', e);
    }

    // Fire-and-forget: log store creation activity — never block the main response
    try {
      void insertActivityLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.STORE_CREATED,
        entityType: ENTITY_TYPES.STORE,
        entityId: store.id,
      });
    } catch (e) {
      console.error('[createStoreAction] Log error:', e);
    }

    revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);
    revalidatePath(STORES_REVALIDATE_PATH);

    storeSubdomain = store.subdomain;

    return formatSuccess(STORE_SUCCESS_MESSAGES.CREATED, store);
  });

  // redirect() throws a special Next.js error and must be called OUTSIDE of
  // actionWrapper so it is not caught and swallowed by the wrapper's try/catch.
  if (!result.hasError && storeSubdomain && locale) {
    redirect({ href: `/stores/${storeSubdomain}`, locale });
  }

  return result;
}
