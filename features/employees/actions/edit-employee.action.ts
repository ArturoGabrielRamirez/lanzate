'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreEmployeeByIdData } from '@/features/employees/data/get-store-employee-by-id.data';
import { editEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import { editEmployeeService } from '@/features/employees/services/employee-management.service';
import type { StoreEmployee } from '@/features/employees/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreAccessContextData } from '@/features/stores/data';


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

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext) {
      throw new Error('errors.store.notFound');
    }

    if (!accessContext.isOwner && employee.userId === dbUser.id) {
      throw new Error('errors.employees.cannotEditSelf');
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
