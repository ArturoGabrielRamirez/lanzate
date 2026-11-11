'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { listStoreCashRegistersData } from '@/features/cash-registers/data/list-store-cash-registers.data';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { CashRegisterSummaryRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getStoreAccessContextByIdData } from '@/features/stores/data/get-store-access-context.data';

/**
 * List Store Cash Registers Action
 *
 * Spec §4.2 "Listar", for `operations/cash-registers` (stage 6). Permission:
 * the owner, `can_manage_branches` or `can_supervise_cash_registers` (§7) —
 * neither alone, so this doesn't fit `requireStoreAccessForAction`'s single
 * `requiredPermission`.
 */
export async function listStoreCashRegistersAction(storeId: string): Promise<ServerResponse<CashRegisterSummaryRow[]>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await getStoreAccessContextByIdData(storeId, dbUser.id);
    if (!accessContext || accessContext.store.deletedAt) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

    const actor = getCashActorContext(accessContext);
    // `isSupervisor` already covers the owner (`getCashActorContext`'s R5).
    const canManageBranches = accessContext.permissions?.can_manage_branches === true;
    if (!actor.isSupervisor && !canManageBranches) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    const result = await listStoreCashRegistersData(storeId, actor.isSupervisor);

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.REGISTERS_FETCHED, result);
  });
}
