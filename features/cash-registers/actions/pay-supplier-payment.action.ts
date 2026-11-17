'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getSupplierPaymentLockTargetsData } from '@/features/cash-registers/data/supplier-payment.data';
import { paySupplierPaymentSchema } from '@/features/cash-registers/schemas/supplier-payment.schema';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import { paySupplierPaymentService } from '@/features/cash-registers/services/pay-supplier-payment.service';
import type { PaySupplierPaymentResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Pay Supplier Payment Action
 *
 * Spec §4.8 "Marcar pagado" (P1). `can_record_cash_movements` is checked here
 * (the owner always passes) AND again inside `paySupplierPaymentService`'s
 * transaction, together with "being the open shift's own cashier, or the
 * owner, or a supervisor".
 */
export async function paySupplierPaymentAction(data: Record<string, unknown>): Promise<ServerResponse<PaySupplierPaymentResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await paySupplierPaymentSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getSupplierPaymentLockTargetsData(validated.supplierPaymentId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);

    const accessContext = await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_record_cash_movements');
    const actor = { ...getCashActorContext(accessContext), userId: dbUser.id };

    const result = await paySupplierPaymentService(
      {
        storeId: targets.storeId,
        supplierPaymentId: validated.supplierPaymentId,
        registerId: targets.registerId,
        paidAmount: validated.paidAmount,
        reason: validated.reason || null,
      },
      actor,
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SUPPLIER_PAYMENT_PAID, result);
  });
}
