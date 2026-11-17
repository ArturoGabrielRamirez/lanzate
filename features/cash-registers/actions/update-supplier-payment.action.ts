'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getSupplierPaymentLockTargetsData } from '@/features/cash-registers/data/supplier-payment.data';
import { updateSupplierPaymentSchema } from '@/features/cash-registers/schemas/supplier-payment.schema';
import { updateSupplierPaymentService } from '@/features/cash-registers/services/update-supplier-payment.service';
import type { UpdateSupplierPaymentResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Update Supplier Payment Action
 *
 * Spec §4.8 "Corregir". `can_supervise_cash_registers` (the owner always
 * passes), checked against the store of the payment.
 */
export async function updateSupplierPaymentAction(data: Record<string, unknown>): Promise<ServerResponse<UpdateSupplierPaymentResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await updateSupplierPaymentSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getSupplierPaymentLockTargetsData(validated.supplierPaymentId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);

    await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_supervise_cash_registers');

    const result = await updateSupplierPaymentService(
      {
        storeId: targets.storeId,
        supplierPaymentId: validated.supplierPaymentId,
        supplierName: validated.supplierName,
        assignedAmount: validated.assignedAmount,
        note: validated.note || null,
      },
      { userId: dbUser.id },
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SUPPLIER_PAYMENT_UPDATED, result);
  });
}
