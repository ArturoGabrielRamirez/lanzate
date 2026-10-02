'use server';

import { requireAuth } from '@/features/auth/utils';
import type { SidebarAccessContext } from '@/features/employees/types/employee.types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getExpiryAlertCountData } from '@/features/product-expiry/data';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import type { StoreLayoutData } from '@/features/stores/types/store';

export async function getStoreLayoutDataAction(subdomain: string) {
  return actionWrapper<StoreLayoutData>(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    // A closed store is gone, full stop — not even read-only for the owner.
    // This is the single gate every page under /stores/[subdomain] passes
    // through (the layout wraps them all), so blocking here is enough —
    // individual pages never get a chance to render past this point.
    if (accessContext.store.deletedAt) {
      throw new Error(STORE_ERROR_MESSAGES.CLOSED);
    }

    const storeId = accessContext.store.id;

    const expiryAlertCount = await getExpiryAlertCountData(storeId);

    const sidebarAccessContext: SidebarAccessContext = accessContext.isOwner
      ? { isOwner: true, permissions: null }
      : { isOwner: false, permissions: accessContext.permissions };

    return formatSuccess('', {
      storeId,
      isEnabled: accessContext.store.isEnabled,
      sidebarAccessContext,
      expiryAlertCount,
    });
  });
}
