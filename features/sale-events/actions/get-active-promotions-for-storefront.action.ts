'use server';

/**
 * Get Active Promotions For Storefront Action
 *
 * Public, unauthenticated read of a store's currently running sale events
 * (status ACTIVE, within date range), trimmed and serialized to the fields
 * the storefront promotions section needs — never the full admin shape.
 */

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getRunningEventsForStoreData } from '@/features/sale-events/data/get-running-events-for-store.data';
import type { StorefrontPromotion } from '@/features/sale-events/types';

export async function getActivePromotionsForStorefrontAction(storeId: string) {
    return actionWrapper(async () => {
        const events = await getRunningEventsForStoreData(storeId);

        const promotions: StorefrontPromotion[] = events.map((event) => ({
            id: event.id,
            name: event.name,
            discountType: event.discountType,
            scope: event.scope,
            value: event.value.toNumber(),
            combinable: event.combinable,
            endAt: event.endAt?.toISOString() ?? null,
        }));

        return formatSuccess('success.saleEvents.fetched', promotions);
    });
}
