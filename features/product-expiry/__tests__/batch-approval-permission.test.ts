/**
 * Regression tests for docs/inventory-batches-expiry.md, hallazgo 3:
 * approveBatchAdjustmentAction/resolveBatchHoldAction (and the Operations →
 * Vencimientos page) must let a non-owner employee through when they hold
 * the dedicated `can_approve_batch_adjustments` permission — not just the
 * store owner.
 *
 * There is no existing convention in this repo for mocking
 * `requireStoreAccessForActionBySubdomain`/`requireAuth` to test actions
 * directly (confirmed: no __tests__ file across any feature mocks it), so
 * this test exercises the exact boolean expression the two actions and the
 * page use — `accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments` —
 * against the real `StoreAccessContext` discriminated union type, the same
 * "simulate the real logic against the real type" convention already used
 * by features/employees/__tests__/integration-gaps.test.ts (canSeeSection).
 */
import { describe, expect, it } from 'vitest';

import type { StoreAccessContext } from '@/features/employees/types/employee.types';

function computeIsOwnerOrAdmin(accessContext: StoreAccessContext): boolean {
  return accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments;
}

const baseStore = {
  id: 'store-001',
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
} as unknown as StoreAccessContext['store'];

const allFalsePermissions = {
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

describe('isOwnerOrAdmin computation (hallazgo 3)', () => {
  it('is true for the store owner, regardless of permissions', () => {
    const ctx: StoreAccessContext = { store: baseStore, isOwner: true, permissions: null };
    expect(computeIsOwnerOrAdmin(ctx)).toBe(true);
  });

  it('is false for a non-owner employee without can_approve_batch_adjustments', () => {
    const ctx: StoreAccessContext = {
      store: baseStore,
      isOwner: false,
      permissions: { ...allFalsePermissions, can_manage_stock: true },
    };
    expect(computeIsOwnerOrAdmin(ctx)).toBe(false);
  });

  it('is true for a non-owner employee granted can_approve_batch_adjustments, even without isOwner', () => {
    const ctx: StoreAccessContext = {
      store: baseStore,
      isOwner: false,
      permissions: { ...allFalsePermissions, can_approve_batch_adjustments: true },
    };
    expect(computeIsOwnerOrAdmin(ctx)).toBe(true);
  });

  it('is false for a non-owner employee with every other permission ON except can_approve_batch_adjustments', () => {
    const ctx: StoreAccessContext = {
      store: baseStore,
      isOwner: false,
      permissions: {
        ...allFalsePermissions,
        can_create_orders: true,
        can_update_orders: true,
        can_create_products: true,
        can_update_products: true,
        can_manage_stock: true,
        can_process_refunds: true,
        can_view_reports: true,
        can_manage_employees: true,
        can_manage_branches: true,
        can_manage_store: true,
        can_manage_promotions: true,
        can_operate_cash_register: true,
        can_record_cash_movements: true,
        can_supervise_cash_registers: true,
        // can_approve_batch_adjustments intentionally left false
      },
    };
    expect(computeIsOwnerOrAdmin(ctx)).toBe(false);
  });
});
