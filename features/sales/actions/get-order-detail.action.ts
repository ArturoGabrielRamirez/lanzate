'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages';
import { getOrderDetailData } from '@/features/sales/data/get-order-detail.data';
import { serializeOrderDetail, type SerializedOrderDetail } from '@/features/sales/utils/serialize-order-detail';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function getOrderDetailAction(orderId: string, storeId: string) {
  return actionWrapper<SerializedOrderDetail>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await requireStoreAccessForAction(storeId, dbUser.id);

    const order = await getOrderDetailData(orderId, storeId);
    if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND);

    return formatSuccess(ORDER_SUCCESS_MESSAGES.FETCHED, serializeOrderDetail(order));
  });
}
