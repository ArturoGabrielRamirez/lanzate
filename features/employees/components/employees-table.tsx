'use client';

/**
 * EmployeesTable Component
 *
 * Displays active store employees as a list of card rows, matching the
 * visual language used by products/orders/branches (BaseSurface column
 * header + BaseCard rows) instead of the generic DataTable primitive.
 */

import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmployeeCardRow } from '@/features/employees/components/employee-card-row';
import { EmployeeListColumnHeader } from '@/features/employees/components/employee-list-column-header';
import type { EmployeesTableProps } from '@/features/employees/types';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { Item } from '@/features/global/components/item/item';

export function EmployeesTable({ employees, storeId: _storeId, subdomain, isOwner, currentUserId }: EmployeesTableProps) {
  const t = useTranslations('store.employees');

  if (employees.length === 0) {
    return (
      <Item
        className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center"
        variant="default"
        layout="vertical"
        icon={<Users className="h-4 w-4" />}
        label={t('noActiveEmployees')}
        iconVariant="primary"
        size="lg"
      />
    );
  }

  return (
    <IndustrialTableShell>
      <EmployeeListColumnHeader />
      <div className="flex flex-col divide-y divide-border">
        {employees.map((employee) => (
          <EmployeeCardRow key={employee.id} employee={employee} subdomain={subdomain} isOwner={isOwner} isSelf={employee.userId === currentUserId} />
        ))}
      </div>
    </IndustrialTableShell>
  );
}
