'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import {
  CASH_REGISTERS_SCREEN_ROUTE_PATTERN,
  CASH_SETTINGS_ROUTE_PATTERN,
} from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { updateStoreCashSettingsSchema } from '@/features/cash-registers/schemas/store-cash-settings.schema';
import { updateStoreCashSettingsService } from '@/features/cash-registers/services/update-store-cash-settings.service';
import type { StoreCashSettingsRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Update Store Cash Settings Action
 *
 * Spec §4.1. "Configurar cajas" is `can_manage_branches` (§3.3), not a
 * column of its own.
 */
export async function updateStoreCashSettingsAction(data: Record<string, unknown>): Promise<ServerResponse<StoreCashSettingsRow>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await updateStoreCashSettingsSchema.validate(data, { abortEarly: false, stripUnknown: true });

    await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_manage_branches');

    const result = await updateStoreCashSettingsService(
      {
        storeId: validated.storeId,
        mode: validated.mode,
        closeTolerance: validated.closeTolerance,
        blindClose: validated.blindClose,
        largeExpenseThreshold: validated.largeExpenseThreshold,
      },
      { userId: dbUser.id },
    );

    // The form lives in settings/pos; the registers screen shows the mode and uses it per row
    revalidatePath(CASH_SETTINGS_ROUTE_PATTERN, 'page');
    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SETTINGS_UPDATED, result);
  });
}
