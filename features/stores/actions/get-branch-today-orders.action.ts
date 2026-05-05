'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getBranchTodayOrdersData, getOwnedStoreByIdData } from '@/features/stores/data';
import type { BranchTodayOrder } from '@/features/stores/types/branch-detail.types';

export async function getBranchTodayOrdersAction(branchId: string, storeId: string) {
  return actionWrapper<BranchTodayOrder[]>(async () => {
    const { dbUser } = await requireAuth();
    const store = await getOwnedStoreByIdData(storeId, dbUser.id);
    if (!store) throw new Error('Store not found');

    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setHours(23, 59, 59, 999);

    const orders = await getBranchTodayOrdersData({ branchId, storeId, start, end });
    return formatSuccess('store.branches.detail.todayActivity.ordersFetched', orders);
  });
}
