'use server';

/**
 * Get Navi Store List Server Action
 *
 * Returns the list of stores available to Navi's store selector for the given user.
 * Includes both owned stores and stores where the user is an active employee,
 * with a role discriminant on each item.
 *
 * @param userId - The database user ID
 * @returns ServerResponse containing NaviStoreOption[]
 */

import type { NaviStoreOption } from '@/features/ai-assistant/types/ai-assistant.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { findUserStoresData } from '@/features/stores/data/find-user-stores.data';


export async function getNaviStoreListAction(
  userId: string
): Promise<ServerResponse<NaviStoreOption[]>> {
  return actionWrapper(async () => {
    const stores = await findUserStoresData(userId);
    const options: NaviStoreOption[] = stores.map((s) => ({
      id: s.id,
      name: s.name,
      subdomain: s.subdomain,
      role: s.role,
    }));
    return formatSuccess('Tiendas cargadas', options);
  });
}
