'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { SALE_EVENT_ERROR_MESSAGES, SALE_EVENT_SUCCESS_MESSAGES } from '@/features/sale-events/constants/messages';
import { updateSaleEventData } from '@/features/sale-events/data';
import { editSaleEventSchema } from '@/features/sale-events/schemas';
import type { EditSaleEventInput } from '@/features/sale-events/schemas';
import { validateSaleEventTargetsService } from '@/features/sale-events/services/validate-sale-event-targets.service';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function updateSaleEventAction(
  id: string,
  subdomain: string,
  input: Record<string, unknown>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext || !accessContext.isOwner) {
      throw new Error(SALE_EVENT_ERROR_MESSAGES.UNAUTHORIZED);
    }

    const validatedData = await editSaleEventSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    }) as EditSaleEventInput;

    // Targets must belong to the store; a product can't be whole and picked (point 10)
    const targets = await validateSaleEventTargetsService(accessContext.store.id, validatedData);

    const event = await updateSaleEventData(id, accessContext.store.id, { ...validatedData, ...targets });

    revalidatePath(`/stores/${subdomain}/products/promotions`);
    await revalidateStorefront({ subdomain });

    return formatSuccess(SALE_EVENT_SUCCESS_MESSAGES.UPDATED, {
      ...event,
      value: event.value.toNumber(),
      startAt: event.startAt.toISOString(),
      endAt: event.endAt?.toISOString() ?? null,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    });
  });
}
