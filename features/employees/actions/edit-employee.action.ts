'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreEmployeeByIdData } from '@/features/employees/data/get-store-employee-by-id.data';
import { editEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import { editEmployeeService } from '@/features/employees/services/employee-management.service';
import type { StoreEmployee } from '@/features/employees/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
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

    if (!employee) {
      throw new Error('errors.employees.notFound');
    }

    // Use the same access-context check the page uses — consistent ownership logic.
    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext || accessContext.store.id !== employee.storeId) {
      throw new Error('errors.employees.notFound');
    }

    const { isOwner } = accessContext;

    if (!isOwner) {
      // Non-owners cannot modify their own permissions (hierarchy: always one level above)
      if (employee.userId === dbUser.id) {
        throw new Error('errors.employees.cannotEditSelf');
      }

      // Acting user must have can_manage_employees to edit anyone
      if (!accessContext.permissions.can_manage_employees) {
        throw new Error('errors.employees.unauthorized');
      }

      // Managers and employees can only edit EMPLOYEE-role targets, not other MANAGERs
      // (only the owner can change a manager's permissions)
      const targetEmployee = await prisma.storeEmployee.findUnique({
        where: { id: employeeId },
        select: { role: true },
      });

      if (targetEmployee?.role === 'MANAGER') {
        throw new Error('errors.employees.unauthorized');
      }
    }

    const updated = await editEmployeeService(
      employeeId,
      validatedData,
      dbUser.id,
      employee.storeId,
    );

    revalidatePath(`/stores/${subdomain}/operations/employees`);

    return formatSuccess('success.employees.updated', updated);
  });
}
