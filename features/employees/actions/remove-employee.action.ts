'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import {
  CASH_REGISTERS_SCREEN_ROUTE_PATTERN,
  CASH_SHIFT_DETAIL_ROUTE_PATTERN,
} from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { getStoreEmployeeByIdData } from '@/features/employees/data/get-store-employee-by-id.data';
import { removeEmployeeService } from '@/features/employees/services/employee-management.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function removeEmployeeAction(employeeId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const employee = await getStoreEmployeeByIdData(employeeId);
    if (!employee) throw new Error('errors.employees.notFound');

    // Verifies access, permission, and that the store is not disabled/closed.
    const accessContext = await requireStoreAccessForAction(
      employee.storeId,
      dbUser.id,
      'can_manage_employees',
    );

    if (!accessContext.isOwner) {
      if (employee.userId === dbUser.id) throw new Error('errors.employees.cannotEditSelf');

      // Only the owner can remove a manager.
      if (employee.role === 'MANAGER') throw new Error('errors.employees.unauthorized');
    }

    const removedEmployeeName =
      employee.user.displayName ?? employee.user.username ?? employee.user.email;
    const removerName =
      dbUser.displayName ?? dbUser.username ?? dbUser.email;

    await removeEmployeeService(
      employeeId,
      dbUser.id,
      employee.storeId,
      employee.userId,
      employee.user.email,
      removedEmployeeName,
      employee.store.name,
      removerName,
    );

    revalidatePath(`/stores/${subdomain}/operations/employees`);
    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');
    // Stage 13: closing a shift (counted or not) changes its detail
    revalidatePath(CASH_SHIFT_DETAIL_ROUTE_PATTERN, 'page');

    return formatSuccess('success.employees.removed', null);
  });
}
