'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { SALE_EVENT_ERROR_MESSAGES, SALE_EVENT_SUCCESS_MESSAGES } from '@/features/sale-events/constants/messages';
import { updateSaleEventStatusData } from '@/features/sale-events/data';
import { SaleEventStatus } from '@/features/sale-events/types';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function archiveSaleEventAction(id: string, subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext || !accessContext.isOwner) {
      throw new Error(SALE_EVENT_ERROR_MESSAGES.UNAUTHORIZED);
    }

    const event = await updateSaleEventStatusData(id, accessContext.store.id, SaleEventStatus.ARCHIVED);

    revalidatePath(`/stores/${subdomain}/products/promotions`);
    await revalidateStorefront({ subdomain });

    return formatSuccess(SALE_EVENT_SUCCESS_MESSAGES.ARCHIVED, {
      ...event,
      value: event.value.toNumber(),
      startAt: event.startAt.toISOString(),
      endAt: event.endAt?.toISOString() ?? null,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    });
  });
}
