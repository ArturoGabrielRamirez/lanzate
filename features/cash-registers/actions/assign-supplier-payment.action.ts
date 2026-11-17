'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashRegisterLockTargetsData } from '@/features/cash-registers/data/get-cash-register-lock-targets.data';
import { assignSupplierPaymentSchema } from '@/features/cash-registers/schemas/supplier-payment.schema';
import { assignSupplierPaymentService } from '@/features/cash-registers/services/assign-supplier-payment.service';
import type { AssignSupplierPaymentResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Assign Supplier Payment Action
 *
 * Spec §4.8 "Asignar". `can_supervise_cash_registers` (the owner always
 * passes), checked against the store of the register.
 */
export async function assignSupplierPaymentAction(data: Record<string, unknown>): Promise<ServerResponse<AssignSupplierPaymentResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await assignSupplierPaymentSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getCashRegisterLockTargetsData(validated.registerId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_supervise_cash_registers');

    const result = await assignSupplierPaymentService(
      {
        storeId: targets.storeId,
        registerId: validated.registerId,
        branchId: targets.branchId,
        supplierName: validated.supplierName,
        assignedAmount: validated.assignedAmount,
        note: validated.note || null,
        contributeNow: validated.contributeNow,
      },
      { userId: dbUser.id },
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SUPPLIER_PAYMENT_ASSIGNED, result);
  });
}
