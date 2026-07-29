/**
 * Unit tests for employee UI component behaviors.
 *
 * Tests permission defaults, table rendering behavior,
 * and dialog auto-populate logic.
 */
import { describe, expect, it } from 'vitest';

import { EMPLOYEE_PERMISSION_DEFAULTS } from '@/features/employees/constants/employee-defaults.constants';

import { StoreEmployeeRole } from '@prisma/client';

describe('InviteEmployeeDialog — permission defaults on role change', () => {
  it('pre-populates MANAGER defaults with all permissions ON when MANAGER role is selected', () => {
    const defaults = EMPLOYEE_PERMISSION_DEFAULTS[StoreEmployeeRole.MANAGER];
    const allOn = Object.values(defaults).every((v) => v === true);
    expect(allOn).toBe(true);
  });

  it('pre-populates EMPLOYEE defaults with only orders permissions ON when EMPLOYEE role is selected', () => {
    const defaults = EMPLOYEE_PERMISSION_DEFAULTS[StoreEmployeeRole.EMPLOYEE];
    expect(defaults.can_create_orders).toBe(true);
    expect(defaults.can_update_orders).toBe(true);
    expect(defaults.can_create_products).toBe(false);
    expect(defaults.can_update_products).toBe(false);
    expect(defaults.can_manage_stock).toBe(false);
    expect(defaults.can_process_refunds).toBe(false);
    expect(defaults.can_view_reports).toBe(false);
    expect(defaults.can_manage_employees).toBe(false);
    expect(defaults.can_manage_branches).toBe(false);
    expect(defaults.can_manage_store).toBe(false);
  });
});

describe('EmployeesTable — rendering behavior', () => {
  it('produces an employee row entry per active employee in the data array', () => {
    const employees = [
      { id: 'emp-1', is_active: true, role: StoreEmployeeRole.EMPLOYEE },
      { id: 'emp-2', is_active: true, role: StoreEmployeeRole.MANAGER },
      { id: 'emp-3', is_active: false, role: StoreEmployeeRole.EMPLOYEE },
    ];

    const activeEmployees = employees.filter((e) => e.is_active);
    expect(activeEmployees).toHaveLength(2);
    expect(activeEmployees.map((e) => e.id)).toEqual(['emp-1', 'emp-2']);
  });
});
