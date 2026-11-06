/**
 * Unit tests for employee-related account limit utilities.
 *
 * Tests the pure limit-checking functions for the employeesPerStore limit
 * without hitting any database or external services.
 *
 * The numbers come from ACCOUNT_LIMITS (FREE 3, PRO 20, ENTERPRISE 100 at the time of writing),
 * not from the tests, so changing a plan's limit does not break them. What they check is the rule:
 * the function returns the configured limit, bigger plans allow more, and a store has reached the
 * limit once it counts that many employees (active plus pending invitations) or more.
 */
import { describe, expect, it } from 'vitest';

import { ACCOUNT_LIMITS } from '@/features/subscriptions/config/accountLimits.constants';
import {
  getEmployeesPerStoreLimit,
  hasReachedEmployeesPerStoreLimit,
} from '@/features/subscriptions/config/accountLimits.utils';

import type { AccountType } from '@prisma/client';

const PLANS: AccountType[] = ['FREE', 'PRO', 'ENTERPRISE'];

describe('getEmployeesPerStoreLimit', () => {
  it.each(PLANS)('returns the configured limit for the %s plan', (plan) => {
    expect(getEmployeesPerStoreLimit(plan)).toBe(ACCOUNT_LIMITS[plan].employeesPerStore);
  });

  it('gives every plan a finite limit of at least one employee', () => {
    for (const plan of PLANS) {
      const limit = getEmployeesPerStoreLimit(plan);
      expect(Number.isFinite(limit)).toBe(true);
      expect(limit).toBeGreaterThanOrEqual(1);
    }
  });

  it('allows more employees on each bigger plan', () => {
    expect(getEmployeesPerStoreLimit('PRO')).toBeGreaterThan(getEmployeesPerStoreLimit('FREE'));
    expect(getEmployeesPerStoreLimit('ENTERPRISE')).toBeGreaterThan(getEmployeesPerStoreLimit('PRO'));
  });
});

describe('hasReachedEmployeesPerStoreLimit', () => {
  it.each(PLANS)('returns true when the count equals the %s limit', (plan) => {
    expect(hasReachedEmployeesPerStoreLimit(plan, getEmployeesPerStoreLimit(plan))).toBe(true);
  });

  it.each(PLANS)('returns true when the count is above the %s limit', (plan) => {
    expect(hasReachedEmployeesPerStoreLimit(plan, getEmployeesPerStoreLimit(plan) + 1)).toBe(true);
  });

  it.each(PLANS)('returns false when the count is one below the %s limit', (plan) => {
    expect(hasReachedEmployeesPerStoreLimit(plan, getEmployeesPerStoreLimit(plan) - 1)).toBe(false);
  });

  it('returns false for an empty store on every plan', () => {
    for (const plan of PLANS) {
      expect(hasReachedEmployeesPerStoreLimit(plan, 0)).toBe(false);
    }
  });

  it('is plan specific: a count that fills FREE is still room on PRO', () => {
    const freeLimit = getEmployeesPerStoreLimit('FREE');

    expect(hasReachedEmployeesPerStoreLimit('FREE', freeLimit)).toBe(true);
    expect(hasReachedEmployeesPerStoreLimit('PRO', freeLimit)).toBe(false);
  });
});
