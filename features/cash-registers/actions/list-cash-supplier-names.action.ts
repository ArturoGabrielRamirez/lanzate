'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { listCashSupplierNamesData } from '@/features/cash-registers/data/list-cash-supplier-names.data';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * List Cash Supplier Names Action
 *
 * Spec §4.7 "Autocompletado de proveedor". Permission: `can_record_cash_movements`
 * (the usual path, registering an expense) or a supervisor (who assigns
 * pending supplier payments, §4.8) — the owner always passes either way.
 */
export async function listCashSupplierNamesAction(storeId: string, query: string): Promise<ServerResponse<string[]>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id);
    const actor = getCashActorContext(accessContext);
    if (!actor.canRecordMovements && !actor.isSupervisor) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);

    const names = await listCashSupplierNamesData(storeId, query.slice(0, 120));
    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SUPPLIER_NAMES_FETCHED, names);
  });
}
