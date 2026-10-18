'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { disableExpiryTrackingService } from '@/features/product-expiry/services/disable-expiry-tracking.service';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

export async function handleDisableExpiryTrackingAction(
  subdomain: string,
  productId: string,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    await disableExpiryTrackingService({ productId, storeId: accessContext.store.id });

    revalidatePath(`/stores/${subdomain}/operations/expiry`);
    revalidatePath(`/stores/${subdomain}/products/${productId}`);
    return formatSuccess('', null);
  });
}
