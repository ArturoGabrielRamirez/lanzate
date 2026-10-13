'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { enableExpiryTrackingService } from '@/features/product-expiry/services/enable-expiry-tracking.service';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

export async function handleEnableExpiryTrackingAction(
  subdomain: string,
  productId: string,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    await enableExpiryTrackingService({ productId, storeId: accessContext.store.id });

    revalidatePath(`/stores/${subdomain}/operations/expiry`);
    revalidatePath(`/stores/${subdomain}/products/${productId}`);
    return formatSuccess('', null);
  });
}
