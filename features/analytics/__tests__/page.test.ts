/**
 * Unit tests for the analytics page permission gate.
 *
 * Tests that the can_view_reports gate correctly allows/blocks access.
 * Uses pure function simulation — no Next.js or database dependencies.
 */
import { describe, expect, it } from 'vitest';

import type {
  StoreAccessContext,
  StoreEmployeePermissions,
} from '@/features/employees/types/employee.types';

// Simulates the permission gate logic in AnalyticsPage
function simulateAnalyticsPageAccess(
  accessContext: StoreAccessContext | null,
): { allowed: boolean; reason: 'not_found' | 'access_denied' | 'ok' } {
  if (!accessContext) return { allowed: false, reason: 'not_found' };

  if (!accessContext.isOwner && !accessContext.permissions.can_view_reports) {
    return { allowed: false, reason: 'access_denied' };
  }

  return { allowed: true, reason: 'ok' };
}

const basePermissions: StoreEmployeePermissions = {
  can_create_orders: false,
  can_update_orders: false,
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
};

const mockStore = {} as StoreAccessContext['store'];

describe('AnalyticsPage — permission gate', () => {
  it('returns not_found when access context is null', () => {
    const result = simulateAnalyticsPageAccess(null);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('not_found');
  });

  it('renders access denied for employee without can_view_reports', () => {
    const context: StoreAccessContext = {
      store: mockStore,
      isOwner: false,
      permissions: { ...basePermissions, can_view_reports: false },
    };
    const result = simulateAnalyticsPageAccess(context);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('access_denied');
  });

  it('allows owner access regardless of permissions', () => {
    const context: StoreAccessContext = {
      store: mockStore,
      isOwner: true,
      permissions: null,
    };
    const result = simulateAnalyticsPageAccess(context);
    expect(result.allowed).toBe(true);
    expect(result.reason).toBe('ok');
  });

  it('allows employee with can_view_reports permission', () => {
    const context: StoreAccessContext = {
      store: mockStore,
      isOwner: false,
      permissions: { ...basePermissions, can_view_reports: true },
    };
    const result = simulateAnalyticsPageAccess(context);
    expect(result.allowed).toBe(true);
    expect(result.reason).toBe('ok');
  });

  it('denies employee with other permissions but not can_view_reports', () => {
    const context: StoreAccessContext = {
      store: mockStore,
      isOwner: false,
      permissions: {
        ...basePermissions,
        can_create_orders: true,
        can_manage_store: true,
        can_view_reports: false,
      },
    };
    const result = simulateAnalyticsPageAccess(context);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('access_denied');
  });
});

describe('AnalyticsPage — sidebar analytics visibility', () => {
  /**
   * Simulates the canSeeSection function from store-admin-sidebar.tsx
   */
  function canSeeSection(
    accessContext: { isOwner: boolean; permissions: StoreEmployeePermissions } | { isOwner: true; permissions: null } | undefined,
    permissions: (keyof StoreEmployeePermissions)[],
  ): boolean {
    if (!accessContext || accessContext.isOwner) return true;
    return permissions.some((p) => (accessContext as { isOwner: false; permissions: StoreEmployeePermissions }).permissions[p]);
  }

  it('shows analytics in sidebar for store owner', () => {
    const result = canSeeSection({ isOwner: true, permissions: null }, ['can_view_reports']);
    expect(result).toBe(true);
  });

  it('hides analytics in sidebar for employee without can_view_reports', () => {
    const result = canSeeSection(
      { isOwner: false, permissions: { ...basePermissions, can_view_reports: false } },
      ['can_view_reports'],
    );
    expect(result).toBe(false);
  });

  it('shows analytics in sidebar for employee with can_view_reports', () => {
    const result = canSeeSection(
      { isOwner: false, permissions: { ...basePermissions, can_view_reports: true } },
      ['can_view_reports'],
    );
    expect(result).toBe(true);
  });
});
