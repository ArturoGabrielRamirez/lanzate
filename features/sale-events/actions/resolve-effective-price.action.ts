'use server';

/**
 * Resolve Effective Price Server Action
 *
 * Wraps the resolveEffectivePrice service for use in client components (POS).
 * Called when adding a variant to the POS cart. Requires a session with
 * permission to sell in the store; the variant must belong to that store.
 */

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { resolveEffectivePrice } from '@/features/sale-events/services/resolve-effective-price.service';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function resolveEffectivePriceAction(variantId: string, storeId: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders');

    const result = await resolveEffectivePrice(variantId, storeId);
    return formatSuccess('success.saleEvents.priceResolved', result);
  });
}
