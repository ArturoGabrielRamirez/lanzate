'use server';

import { requireAuth } from '@/features/auth/utils';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages';
import { getOrderDetailCashContextData } from '@/features/sales/data/get-order-detail.data';
import type { OrderDetailCashContext } from '@/features/sales/types/order-detail.types';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Order Detail Cash Context Action
 *
 * The viewer's cash-registers context for the order detail (cash registers
 * spec §6.2, stage 11): what `getOrderDetailCashContextData` reads plus who
 * the viewer is for cash registers (owner, supervisor), from the access
 * context. The detail uses it only to show or hide: every action re-checks.
 *
 * Separate from `getOrderDetailAction` so the dozen fetchers of the page that
 * don't need it don't carry it; only the payments and actions cards call it.
 */
export async function getOrderDetailCashContextAction(orderId: string, storeId: string) {
  return actionWrapper<OrderDetailCashContext>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id);
    const actor = getCashActorContext(accessContext);

    const row = await getOrderDetailCashContextData(orderId, storeId, dbUser.id);

    return formatSuccess(ORDER_SUCCESS_MESSAGES.FETCHED, {
      ...row,
      isOwner: actor.isOwner,
      isSupervisor: actor.isSupervisor,
    });
  });
}
