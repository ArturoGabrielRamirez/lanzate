'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { updateSaleEventStatusData } from '@/features/sale-events/data';
import { SaleEventStatus } from '@/features/sale-events/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function archiveSaleEventAction(id: string, subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext || !accessContext.isOwner) {
      throw new Error('errors.store.unauthorized');
    }

    const event = await updateSaleEventStatusData(id, accessContext.store.id, SaleEventStatus.ARCHIVED);

    revalidatePath(`/stores/${subdomain}/promotions`);

    return formatSuccess('success.saleEvents.archived', {
      ...event,
      value: event.value.toNumber(),
      startAt: event.startAt.toISOString(),
      endAt: event.endAt?.toISOString() ?? null,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    });
  });
}
