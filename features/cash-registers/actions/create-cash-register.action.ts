'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { createCashRegisterSchema } from '@/features/cash-registers/schemas/cash-register.schema';
import { createCashRegisterService } from '@/features/cash-registers/services/create-cash-register.service';
import type { CashRegisterRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/** Create Cash Register Action — spec §4.2 "Crear". */
export async function createCashRegisterAction(data: Record<string, unknown>): Promise<ServerResponse<CashRegisterRow>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await createCashRegisterSchema.validate(data, { abortEarly: false, stripUnknown: true });

    await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_manage_branches');

    const result = await createCashRegisterService(
      { storeId: validated.storeId, branchId: validated.branchId, name: validated.name },
      { userId: dbUser.id },
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.REGISTER_CREATED, result);
  });
}
