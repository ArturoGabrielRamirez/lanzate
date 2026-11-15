'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import {
  CASH_REGISTERS_SCREEN_ROUTE_PATTERN,
  CASH_SHIFT_DETAIL_ROUTE_PATTERN,
} from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { getStoreEmployeeByIdData } from '@/features/employees/data/get-store-employee-by-id.data';
import { editEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import { editEmployeeService } from '@/features/employees/services/employee-management.service';
import type { StoreEmployee } from '@/features/employees/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import { prisma } from '@/lib/prisma';

export async function editEmployeeAction(
  employeeId: string,
  subdomain: string,
  formData: Record<string, unknown>,
) {
  return actionWrapper<StoreEmployee>(async () => {
    const { dbUser } = await requireAuth();

    const validatedData = await editEmployeeSchema.validate(formData, {
      abortEarly: false,
      stripUnknown: true,
    });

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

      // Managers can only edit EMPLOYEE-role targets — only the owner can change a manager's permissions.
      const target = await prisma.storeEmployee.findUnique({
        where: { id: employeeId },
        select: { role: true },
      });
      if (target?.role === 'MANAGER') throw new Error('errors.employees.unauthorized');
    }

    const updated = await editEmployeeService(employeeId, validatedData, dbUser.id, employee.storeId);

    revalidatePath(`/stores/${subdomain}/operations/employees`);
    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');
    // Stage 13: closing a shift (counted or not) changes its detail
    revalidatePath(CASH_SHIFT_DETAIL_ROUTE_PATTERN, 'page');

    return formatSuccess('success.employees.updated', updated);
  });
}
