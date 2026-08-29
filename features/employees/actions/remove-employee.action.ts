'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreEmployeeByIdData } from '@/features/employees/data/get-store-employee-by-id.data';
import { removeEmployeeService } from '@/features/employees/services/employee-management.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function removeEmployeeAction(employeeId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const employee = await getStoreEmployeeByIdData(employeeId);

    if (!employee) {
      throw new Error('errors.employees.notFound');
    }

    await removeEmployeeService(employeeId, dbUser.id, employee.storeId);

    revalidatePath(`/stores/${subdomain}/operations/employees`);

    return formatSuccess('Empleado removido exitosamente.', null);
  });
}
