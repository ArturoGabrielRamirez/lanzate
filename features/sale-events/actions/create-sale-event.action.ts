'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { createSaleEventData } from '@/features/sale-events/data';
import { createSaleEventSchema } from '@/features/sale-events/schemas';
import type { CreateSaleEventInput } from '@/features/sale-events/schemas';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { SALE_EVENT_ERROR_MESSAGES, SALE_EVENT_SUCCESS_MESSAGES } from '@/features/sale-events/constants/messages';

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

    const validatedData = await createSaleEventSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    }) as CreateSaleEventInput;

    const event = await createSaleEventData(accessContext.store.id, validatedData);

    revalidatePath(`/stores/${subdomain}/promotions`);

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
