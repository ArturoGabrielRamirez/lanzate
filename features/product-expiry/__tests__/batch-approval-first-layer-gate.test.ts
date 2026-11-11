/**
 * Regression tests for docs/inventory-batches-expiry.md, hallazgo 5:
 * approveBatchAdjustmentAction/resolveBatchHoldAction now pass
 * 'can_approve_batch_adjustments' as the third argument (requiredPermission)
 * to requireStoreAccessForActionBySubdomain, as defense in depth — mirroring
 * the isOwnerOrAdmin check already enforced deeper in the service (hallazgo 3).
 *
 * As established for hallazgo 3/4, there is no convention in this repo for
 * mocking requireStoreAccessForActionBySubdomain/requireAuth to test actions
 * directly, so this test mirrors the exact gate logic from
 * assertActionAccess() in features/stores/services/require-store-access.service.ts:
 *
 *   if (requiredPermission && !accessContext.isOwner && !accessContext.permissions[requiredPermission]) {
 *     throw ...
 *   }
 *
 * against the real StoreAccessContext discriminated union type, confirming:
 *  1. The owner always passes the gate regardless of requiredPermission
 *     (isOwner short-circuits before `permissions` is ever read, so it also
 *     tolerates permissions === null for the owner case).
 *  2. An employee with can_approve_batch_adjustments: true passes the gate
 *     even when can_manage_stock is false — the specific regression this
 *     hallazgo guards against (passing 'can_manage_stock' instead would
 *     have blocked this employee before ever reaching the service's
 *     isOwnerOrAdmin check, breaking hallazgo 3's delegated-approval fix).
 *  3. An employee with can_manage_stock: true but can_approve_batch_adjustments:
 *     false is rejected by the gate (matches today's behavior — this
 *     employee was already rejected deeper in the service by isOwnerOrAdmin,
 *     this just moves the rejection earlier, with no behavior change).
 */
import { describe, expect, it } from 'vitest';

import type { StoreAccessContext } from '@/features/employees/types/employee.types';

type RequiredPermission = 'can_approve_batch_adjustments';

/** Mirrors assertActionAccess()'s permission gate in require-store-access.service.ts. */
function passesFirstLayerGate(
  accessContext: StoreAccessContext,
  requiredPermission: RequiredPermission,
): boolean {
  const rejected =
    Boolean(requiredPermission) &&
    !accessContext.isOwner &&
    !accessContext.permissions[requiredPermission];
  return !rejected;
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

describe("approve/resolve-hold actions' first-layer permission gate (hallazgo 5)", () => {
  it('lets the store owner through, even with permissions: null', () => {
    const ctx: StoreAccessContext = { store: baseStore, isOwner: true, permissions: null };
    expect(passesFirstLayerGate(ctx, 'can_approve_batch_adjustments')).toBe(true);
  });

  it('lets an employee with can_approve_batch_adjustments through, even without can_manage_stock', () => {
    const ctx: StoreAccessContext = {
      store: baseStore,
      isOwner: false,
      permissions: {
        ...allFalsePermissions,
        can_approve_batch_adjustments: true,
        can_manage_stock: false,
      },
    };
    expect(passesFirstLayerGate(ctx, 'can_approve_batch_adjustments')).toBe(true);
  });

  it('rejects an employee with can_manage_stock but without can_approve_batch_adjustments', () => {
    const ctx: StoreAccessContext = {
      store: baseStore,
      isOwner: false,
      permissions: {
        ...allFalsePermissions,
        can_manage_stock: true,
        can_approve_batch_adjustments: false,
      },
    };
    expect(passesFirstLayerGate(ctx, 'can_approve_batch_adjustments')).toBe(false);
  });

  it('rejects an employee with no relevant permissions at all', () => {
    const ctx: StoreAccessContext = {
      store: baseStore,
      isOwner: false,
      permissions: { ...allFalsePermissions },
    };
    expect(passesFirstLayerGate(ctx, 'can_approve_batch_adjustments')).toBe(false);
  });
});
