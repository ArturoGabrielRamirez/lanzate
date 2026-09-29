'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getSaleEventsData } from '@/features/sale-events/data';
import { type SaleEventStatus } from '@/features/sale-events/types';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function getSaleEventsAction(
  subdomain: string,
  filters?: { search?: string; status?: SaleEventStatus },
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext || !accessContext.isOwner) {
      throw new Error('errors.store.unauthorized');
    }

    const { events } = await getSaleEventsData(accessContext.store.id, filters);

    // Serialize Decimal and Date fields for safe client transfer
    const serialized = events.map((event) => ({
      ...event,
      value: event.value.toNumber(),
      startAt: event.startAt.toISOString(),
      endAt: event.endAt?.toISOString() ?? null,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    }));

    return formatSuccess('success.saleEvents.fetched', serialized);
  });
}
