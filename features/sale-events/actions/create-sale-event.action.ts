'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { SALE_EVENT_ERROR_MESSAGES, SALE_EVENT_SUCCESS_MESSAGES } from '@/features/sale-events/constants/messages';
import { createSaleEventData } from '@/features/sale-events/data';
import { createSaleEventSchema } from '@/features/sale-events/schemas';
import type { CreateSaleEventInput } from '@/features/sale-events/schemas';
import { validateSaleEventTargetsService } from '@/features/sale-events/services/validate-sale-event-targets.service';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';

export async function createSaleEventAction(
  subdomain: string,
  input: Record<string, unknown>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext || !accessContext.isOwner) {
      throw new Error(SALE_EVENT_ERROR_MESSAGES.UNAUTHORIZED);
    }

    // Freezes new promotions while there's a pending account deletion —
    // yours or the store owner's — same pattern as create-product/
    // create-branch (docs/account-store-branch-lifecycle.md §7, #35).
    // Only the owner can create sale events here (no employee actor
    // possible), so actorUserId === ownerId in practice, but passed
    // anyway for consistency with every other call-site.
    if (await isStoreOwnerPendingDeletionData(accessContext.store.id, dbUser.id)) {
      throw new Error(SALE_EVENT_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    const validatedData = await createSaleEventSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    }) as CreateSaleEventInput;

    // Targets must belong to the store; a product can't be whole and picked (point 10)
    const targets = await validateSaleEventTargetsService(accessContext.store.id, validatedData);

    const event = await createSaleEventData(accessContext.store.id, { ...validatedData, ...targets });

    revalidatePath(`/stores/${subdomain}/products/promotions`);
    await revalidateStorefront({ subdomain });

    return formatSuccess(SALE_EVENT_SUCCESS_MESSAGES.CREATED, {
      ...event,
      value: event.value.toNumber(),
      startAt: event.startAt.toISOString(),
      endAt: event.endAt?.toISOString() ?? null,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    });
  });
}
