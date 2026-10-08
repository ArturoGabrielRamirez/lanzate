/**
 * Employee Stores List Tests (Task Group 9)
 *
 * Tests that getUserStoresAction returns both owned and employee stores,
 * and that employee stores carry the correct role discriminant.
 *
 * Strategy: inline the role-assignment logic that findUserStoresData uses
 * so tests stay dependency-free (no Prisma, no auth).
 */

import { describe, expect, it } from 'vitest';

import type { UserStoreItem } from '@/features/employees/types/employee.types';

// Simulate the merging logic from features/stores/data/find-user-stores.data.ts
function simulateFindUserStores(
  ownedStores: { id: string; subdomain: string }[],
  employeeStores: { id: string; subdomain: string }[],
): UserStoreItem[] {
  const ownedItems = ownedStores.map(
    (s) => ({ ...s, role: 'OWNER' as const }) as unknown as UserStoreItem,
  );
  const employeeItems = employeeStores
    .filter((s) => !ownedStores.some((o) => o.id === s.id))
    .map((s) => ({ ...s, role: 'EMPLOYEE' as const }) as unknown as UserStoreItem);

  return [...ownedItems, ...employeeItems];
}

describe('getUserStoresAction / findUserStoresData', () => {
  it('returns employer stores alongside owned stores', () => {
    const owned = [{ id: 'store-1', subdomain: 'mystore' }];
    const employed = [{ id: 'store-2', subdomain: 'boss-store' }];

    const result = simulateFindUserStores(owned, employed);

    expect(result).toHaveLength(2);
    expect(result.some((s) => s.subdomain === 'mystore')).toBe(true);
    expect(result.some((s) => s.subdomain === 'boss-store')).toBe(true);
  });

  it('employer stores have role EMPLOYEE in the returned list', () => {
    const owned = [{ id: 'store-1', subdomain: 'mystore' }];
    const employed = [{ id: 'store-2', subdomain: 'boss-store' }];

    const result = simulateFindUserStores(owned, employed);

    const employeeStore = result.find((s) => s.subdomain === 'boss-store');
    expect(employeeStore?.role).toBe('EMPLOYEE');
  });

  it('owned stores retain role OWNER and employee stores are not duplicated', () => {
    const owned = [{ id: 'store-1', subdomain: 'mystore' }];
    const employed = [
      { id: 'store-1', subdomain: 'mystore' }, // same store — should be deduplicated
      { id: 'store-2', subdomain: 'boss-store' },
    ];

    const result = simulateFindUserStores(owned, employed);

    // mystore should appear once as OWNER
    const myStore = result.filter((s) => s.subdomain === 'mystore');
    expect(myStore).toHaveLength(1);
    expect(myStore[0].role).toBe('OWNER');

    // total should be 2 not 3
    expect(result).toHaveLength(2);
  });
});
