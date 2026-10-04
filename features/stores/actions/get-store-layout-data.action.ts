'use server';

import { requireAuth } from '@/features/auth/utils';
import type { SidebarAccessContext } from '@/features/employees/types/employee.types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { getStoreNotificationsData } from '@/features/stores/data/get-store-notifications.data';
import type { StoreLayoutData } from '@/features/stores/types/store';

export async function getStoreLayoutDataAction(subdomain: string) {
  return actionWrapper<StoreLayoutData>(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    const storeId = accessContext.store.id;

    const [notificationsData, sidebarAccessContext] = await Promise.all([
      getStoreNotificationsData(storeId),
      Promise.resolve(
        accessContext.isOwner
          ? { isOwner: true as const, permissions: null }
          : { isOwner: false as const, permissions: accessContext.permissions },
      ),
    ]);

    return formatSuccess('', { storeId, sidebarAccessContext, notificationsData });
  });
}
