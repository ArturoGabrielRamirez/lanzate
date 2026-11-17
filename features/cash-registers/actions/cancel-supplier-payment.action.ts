'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getSupplierPaymentLockTargetsData } from '@/features/cash-registers/data/supplier-payment.data';
import { cancelSupplierPaymentSchema } from '@/features/cash-registers/schemas/supplier-payment.schema';
import { cancelSupplierPaymentService } from '@/features/cash-registers/services/cancel-supplier-payment.service';
import type { CancelSupplierPaymentResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Cancel Supplier Payment Action
 *
 * Spec §4.8 "Cancelar". `can_supervise_cash_registers` (the owner always
 * passes), checked against the store of the payment. The reason is required.
 */
export async function cancelSupplierPaymentAction(data: Record<string, unknown>): Promise<ServerResponse<CancelSupplierPaymentResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await cancelSupplierPaymentSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getSupplierPaymentLockTargetsData(validated.supplierPaymentId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);

    await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_supervise_cash_registers');

    const result = await cancelSupplierPaymentService(
      { storeId: targets.storeId, supplierPaymentId: validated.supplierPaymentId, reason: validated.reason },
      { userId: dbUser.id },
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SUPPLIER_PAYMENT_CANCELLED, result);
  });
}
