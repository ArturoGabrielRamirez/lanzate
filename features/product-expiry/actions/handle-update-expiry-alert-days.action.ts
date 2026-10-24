'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { updateExpiryAlertDaysService } from '@/features/product-expiry/services/update-expiry-alert-days.service';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

export async function handleUpdateExpiryAlertDaysAction(
  subdomain: string,
  productId: string,
  days: number | null,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    await updateExpiryAlertDaysService({ productId, storeId: accessContext.store.id, days });

    revalidatePath(`/stores/${subdomain}/products/expiry`);
    return formatSuccess('', null);
  });
}
