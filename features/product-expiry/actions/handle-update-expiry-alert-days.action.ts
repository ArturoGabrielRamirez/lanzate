'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { prisma } from '@/features/core';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

export async function handleUpdateExpiryAlertDaysAction(
  subdomain: string,
  productId: string,
  days: number | null,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    await prisma.product.update({
      where: { id: productId, storeId: accessContext.store.id },
      data: { expiryAlertDaysOverride: days },
    });

    revalidatePath(`/stores/${subdomain}/operations/expiry`);
    return formatSuccess('', null);
  });
}
