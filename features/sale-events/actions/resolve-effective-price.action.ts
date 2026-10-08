'use server';

/**
 * Resolve Effective Price Server Action
 *
 * Wraps the resolveEffectivePrice service for use in client components (POS).
 * Called when adding a variant to the POS cart.
 */

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { resolveEffectivePrice } from '@/features/sale-events/services/resolve-effective-price.service';

export async function resolveEffectivePriceAction(
  variantId: string,
  storeId: string,
  cartProductIds?: string[],
) {
  return actionWrapper(async () => {
    const result = await resolveEffectivePrice(variantId, storeId, cartProductIds);
    return formatSuccess('success.saleEvents.priceResolved', result);
  });
}
