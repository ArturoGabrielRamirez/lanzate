'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getExpiryActivationPreviewSchema } from '@/features/product-expiry/schemas';
import type { GetExpiryActivationPreviewInput } from '@/features/product-expiry/schemas';
import { getExpiryActivationPreviewService } from '@/features/product-expiry/services/get-expiry-activation-preview.service';
import type { ExpiryActivationPreview } from '@/features/product-expiry/types';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

/**
 * Read-only preview for the "activate expiry with lots" wizard (spec 4.1).
 *
 * Accepts either permission: `can_update_products` (activate directly) or `can_manage_stock` (declare the
 * initial lots). One access query without a required permission, then both flags are derived from the
 * context. The open-orders summary is only read when the person can declare lots.
 */
export async function getExpiryActivationPreviewAction(subdomain: string, productId: string) {
  return actionWrapper<ExpiryActivationPreview>(async () => {
    const { dbUser } = await requireAuth();
    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id);

    const canActivateDirect = accessContext.isOwner || Boolean(accessContext.permissions.can_update_products);
    const canDeclareLots = accessContext.isOwner || Boolean(accessContext.permissions.can_manage_stock);
    if (!canActivateDirect && !canDeclareLots) throw new Error(STORE_ERROR_MESSAGES.NO_PERMISSION);

    const validated = (await getExpiryActivationPreviewSchema.validate(
      { productId },
      { abortEarly: false, stripUnknown: true },
    )) as GetExpiryActivationPreviewInput;

    const preview = await getExpiryActivationPreviewService({
      storeId: accessContext.store.id,
      productId: validated.productId,
      canActivateDirect,
      canDeclareLots,
      includeOrders: canDeclareLots,
    });

    return formatSuccess('', preview);
  });
}
