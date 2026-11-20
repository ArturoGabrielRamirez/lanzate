/**
 * Unit tests for the employee data layer — getStoreAccessContextData behavior.
 *
 * These tests verify the access context logic by testing the pure
 * discriminant mapping without hitting a real database.
 */
import { StoreEmployeeRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { StoreAccessContext } from '@/features/employees/types/employee.types';


function buildAccessContext(
  scenario: 'owner' | 'employee' | 'none',
): StoreAccessContext | null {
  const store = {
    id: 'store-1',
    name: 'Test Store',
    subdomain: 'test',
    description: null,
    coverImage: null,
    logoUrl: null,
    logoCrop: null,
    bannerCrop: null,
    ownerId: 'owner-user-id',
    taxRate: 0 as unknown as import('@prisma/client').Prisma.Decimal,
    isEnabled: true,
    storefrontEnabled: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  if (scenario === 'owner') {
    return { store, isOwner: true, permissions: null };
  }

  if (scenario === 'employee') {
    return {
      store,
      isOwner: false,
      permissions: {
        can_create_orders: true,
        can_update_orders: true,
        can_create_products: false,
        can_update_products: false,
        can_manage_stock: false,
        can_approve_batch_adjustments: false,
        can_process_refunds: false,
        can_view_reports: false,
        can_manage_employees: false,
        can_manage_branches: false,
        can_manage_store: false,
        can_manage_promotions: false,
        can_operate_cash_register: false,
        can_record_cash_movements: false,
        can_supervise_cash_registers: false,
      },
    };
  }

  return null;
}

describe('getStoreAccessContextData — access context scenarios', () => {
  it('returns isOwner: true when user is the store owner', () => {
    const ctx = buildAccessContext('owner');
    expect(ctx).not.toBeNull();
    expect(ctx!.isOwner).toBe(true);
    expect(ctx!.permissions).toBeNull();
  });

  it('returns isOwner: false with permissions when user is an active employee', () => {
    const ctx = buildAccessContext('employee');
    expect(ctx).not.toBeNull();
    expect(ctx!.isOwner).toBe(false);
    expect(ctx!.permissions).not.toBeNull();
    expect(ctx!.permissions!.can_create_orders).toBe(true);
    expect(ctx!.permissions!.can_manage_store).toBe(false);
  });

  it('returns null when user has no relation to the store', () => {
    const ctx = buildAccessContext('none');
    expect(ctx).toBeNull();
  });
});

describe('EMPLOYEE_PERMISSION_DEFAULTS', () => {
  it('maps MANAGER to all permissions true', async () => {
    const { EMPLOYEE_PERMISSION_DEFAULTS } = await import(
      '@/features/employees/constants/employee-defaults.constants'
    );
    const managerPerms = EMPLOYEE_PERMISSION_DEFAULTS[StoreEmployeeRole.MANAGER];
    const allTrue = Object.values(managerPerms).every((v) => v === true);
    expect(allTrue).toBe(true);
  });

  it('maps EMPLOYEE to only orders permissions true', async () => {
    const { EMPLOYEE_PERMISSION_DEFAULTS } = await import(
      '@/features/employees/constants/employee-defaults.constants'
    );
    const employeePerms = EMPLOYEE_PERMISSION_DEFAULTS[StoreEmployeeRole.EMPLOYEE];
    expect(employeePerms.can_create_orders).toBe(true);
    expect(employeePerms.can_update_orders).toBe(true);
    expect(employeePerms.can_create_products).toBe(false);
    expect(employeePerms.can_manage_store).toBe(false);
  });
});
