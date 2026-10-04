'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { prisma } from '@/features/core';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function handleDisableExpiryTrackingAction(
  subdomain: string,
  productId: string,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    }

    if (!accessContext.isOwner && !accessContext.permissions?.can_manage_stock) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    }

    await prisma.product.update({
      where: { id: productId, storeId: accessContext.store.id },
      data: { tracksExpiry: false, expiryAlertDaysOverride: null },
    });

    revalidatePath(`/stores/${subdomain}/operations/expiry`);
    revalidatePath(`/stores/${subdomain}/products/${productId}`);
  });
}
