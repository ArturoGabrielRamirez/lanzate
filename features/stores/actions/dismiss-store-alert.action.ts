'use server';

import { requireAuth } from '@/features/auth/utils';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { upsertStoreAlertDismissalData } from '@/features/stores/data/dismiss-store-alert.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

import type { StoreAlertType } from '@prisma/client';

export async function dismissStoreAlertAction(
  storeId: string,
  batchId: string,
  alertType: StoreAlertType,
): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    // No specific permission required — basic store membership is enough:
    // the alert row only ever renders to a user who already passed the
    // canSeeExpiry gate upstream in the store layout.
    await requireStoreAccessForAction(storeId, dbUser.id);
    await upsertStoreAlertDismissalData(storeId, dbUser.id, batchId, alertType);
    return formatSuccess('', null);
  });
}
