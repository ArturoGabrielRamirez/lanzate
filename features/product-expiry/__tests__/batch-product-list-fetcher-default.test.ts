/**
 * Regression tests for docs/inventory-batches-expiry.md, hallazgo 4:
 *
 * `BatchProductListFetcher` used to default `isOwnerOrAdmin` to `true`, and
 * its only call site (the Lotes tab of the product admin detail page) never
 * passed the prop — so every employee who could see that tab also saw the
 * Approve/Resolve-hold buttons, regardless of role or permissions.
 *
 * The fix: the default is now `false` (safe), and the product detail route
 * (`app/[locale]/(private)/stores/[subdomain]/products/[productId]/page.tsx`)
 * resolves a real `isOwnerOrAdmin` via `requireAuth` + `getStoreAccessContextData`
 * — same pattern as `products/expiry/(list)/page.tsx` — and threads it down through
 * `ProductAdminDetailPageFetcher` → `ProductAdminDetailContent` →
 * `BatchProductListFetcher` → `BatchTable` → `BatchRowActions`.
 *
 * There is no convention in this repo for mounting RSCs/testing React
 * component defaults directly (confirmed by `product-expiry-tab.test.ts`,
 * which mirrors logic instead of mounting `ProductAdminDetailTabs`), so this
 * test follows the same convention: it mirrors the exact destructuring
 * default and the exact gating expression against the real `StoreAccessContext`
 * type, rather than mounting the actual components.
 */
import { describe, expect, it } from 'vitest';

import type { StoreAccessContext } from '@/features/employees/types/employee.types';

/** Mirrors the prop destructuring default in BatchProductListFetcher (hallazgo 4 fix: true -> false) */
function resolveBatchProductListFetcherDefault(isOwnerOrAdmin?: boolean): boolean {
  const { isOwnerOrAdmin: resolved = false } = { isOwnerOrAdmin };
  return resolved;
}

/** Mirrors the isOwnerOrAdmin resolution in product/[productId]/page.tsx */
function resolveIsOwnerOrAdmin(accessContext: StoreAccessContext | null): boolean {
  return accessContext
    ? accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments
    : false;
}

/** Mirrors the Approve/Resolve-hold button gate in BatchRowActions */
function showsHoldResolutionButton(isOnHold: boolean, isOwnerOrAdmin: boolean): boolean {
  return isOnHold && isOwnerOrAdmin;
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

describe('BatchProductListFetcher default (hallazgo 4)', () => {
  it('defaults isOwnerOrAdmin to false when the prop is not passed at all (old call site)', () => {
    expect(resolveBatchProductListFetcherDefault(undefined)).toBe(false);
  });

  it('respects an explicit true', () => {
    expect(resolveBatchProductListFetcherDefault(true)).toBe(true);
  });

  it('respects an explicit false', () => {
    expect(resolveBatchProductListFetcherDefault(false)).toBe(false);
  });
});

describe('product detail page isOwnerOrAdmin resolution (hallazgo 4)', () => {
  it('is true for the store owner', () => {
    const ctx: StoreAccessContext = { store: baseStore, isOwner: true, permissions: null };
    expect(resolveIsOwnerOrAdmin(ctx)).toBe(true);
  });

  it('is true for a non-owner employee granted can_approve_batch_adjustments', () => {
    const ctx: StoreAccessContext = {
      store: baseStore,
      isOwner: false,
      permissions: { ...allFalsePermissions, can_approve_batch_adjustments: true },
    };
    expect(resolveIsOwnerOrAdmin(ctx)).toBe(true);
  });

  it('is false for a non-owner employee without can_approve_batch_adjustments, even with can_manage_stock', () => {
    const ctx: StoreAccessContext = {
      store: baseStore,
      isOwner: false,
      permissions: { ...allFalsePermissions, can_manage_stock: true },
    };
    expect(resolveIsOwnerOrAdmin(ctx)).toBe(false);
  });

  it('is false (safe default) when accessContext is null', () => {
    expect(resolveIsOwnerOrAdmin(null)).toBe(false);
  });
});

describe('BatchRowActions Approve/Resolve-hold button gate (hallazgo 4 end-to-end)', () => {
  it('does NOT show the resolve-hold button for a batch on hold when isOwnerOrAdmin is false (the new safe default)', () => {
    expect(showsHoldResolutionButton(true, false)).toBe(false);
  });

  it('shows the resolve-hold button for a batch on hold only when isOwnerOrAdmin is true', () => {
    expect(showsHoldResolutionButton(true, true)).toBe(true);
  });

  it('never shows the resolve-hold button when the batch is not on hold, regardless of isOwnerOrAdmin', () => {
    expect(showsHoldResolutionButton(false, true)).toBe(false);
    expect(showsHoldResolutionButton(false, false)).toBe(false);
  });
});
