'use server';

import { requireAuth } from '@/features/auth/utils';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { MARKETPLACE_ERROR_MESSAGES, MARKETPLACE_SUCCESS_MESSAGES } from '@/features/marketplace/constants/messages';
import { getMpAccountSummaryService } from '@/features/marketplace/services/get-mp-account-summary.service';
import type { MpAccountSummary } from '@/features/marketplace/types/marketplace.types';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';

export async function getMpAccountSummaryAction(
  storeId: string
): Promise<ServerResponse<MpAccountSummary>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const store = await getOwnedStoreByIdData(storeId, dbUser.id);
    if (!store) throw new Error(MARKETPLACE_ERROR_MESSAGES.NOT_OWNER);

    const summary = await getMpAccountSummaryService(storeId);
    return formatSuccess(MARKETPLACE_SUCCESS_MESSAGES.STATUS_FETCHED, summary);
  });
}
