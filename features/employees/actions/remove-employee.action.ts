'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreEmployeeByIdData } from '@/features/employees/data/get-store-employee-by-id.data';
import { removeEmployeeService } from '@/features/employees/services/employee-management.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { prisma } from '@/lib/prisma';

export async function removeEmployeeAction(employeeId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const employee = await getStoreEmployeeByIdData(employeeId);
    if (!employee) throw new Error('errors.employees.notFound');

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
    if (!accessContext || accessContext.store.id !== employee.storeId) throw new Error('errors.employees.notFound');

    const { isOwner } = accessContext;
    if (!isOwner) {
      if (employee.userId === dbUser.id) throw new Error('errors.employees.cannotEditSelf');
      if (!accessContext.permissions.can_manage_employees) throw new Error('errors.employees.unauthorized');
      const target = await prisma.storeEmployee.findUnique({ where: { id: employeeId }, select: { role: true } });
      if (target?.role === 'MANAGER') throw new Error('errors.employees.unauthorized');
    }

    await removeEmployeeService(employeeId, dbUser.id, employee.storeId);

    revalidatePath(`/stores/${subdomain}/operations/employees`);

    return formatSuccess('success.employees.removed', null);
  });
}
