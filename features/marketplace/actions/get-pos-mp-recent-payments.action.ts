'use server';

import { requireAuth } from '@/features/auth/utils';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { MARKETPLACE_ERROR_MESSAGES, MARKETPLACE_SUCCESS_MESSAGES } from '@/features/marketplace/constants/messages';
import { getMpRecentPaymentsService } from '@/features/marketplace/services/get-mp-recent-payments.service';
import type { MpPaymentSummary } from '@/features/marketplace/types/marketplace.types';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';

export async function getPosMpRecentPaymentsAction(
  storeId: string
): Promise<ServerResponse<MpPaymentSummary[]>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const store = await getOwnedStoreByIdData(storeId, dbUser.id);
    if (!store) throw new Error(MARKETPLACE_ERROR_MESSAGES.NOT_OWNER);

    const payments = await getMpRecentPaymentsService(storeId);
    return formatSuccess(MARKETPLACE_SUCCESS_MESSAGES.STATUS_FETCHED, payments);
  });
}
