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

export function EmployeesTable({ employees, storeId: _storeId, subdomain }: EmployeesTableProps) {
  const t = useTranslations('store.employees');

  if (employees.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 ring-1 ring-border shadow-sm">
          <Users className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="max-w-[400px] text-center text-sm text-muted-foreground leading-relaxed">
          {t('noActiveEmployees')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <EmployeeListColumnHeader />
      {employees.map((employee) => (
        <EmployeeCardRow key={employee.id} employee={employee} subdomain={subdomain} />
      ))}
    </div>
  );
}
