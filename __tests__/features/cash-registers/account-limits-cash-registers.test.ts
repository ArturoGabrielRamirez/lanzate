/**
 * cashRegistersPerBranch account limit — cash registers spec §4.2
 *
 * The numbers come from ACCOUNT_LIMITS (FREE 1, PRO 5, ENTERPRISE 20 when this
 * was written), not from the tests. What they check is the rule: the function
 * returns the configured limit, bigger plans allow more, and a branch has
 * reached the limit once it counts that many active registers or more. FREE
 * must allow at least the "Caja principal" every branch gets.
 */

import { describe, it, expect } from 'bun:test';

import {
  getCashRegistersPerBranchLimit,
  hasReachedCashRegistersPerBranchLimit,
} from '@/features/subscriptions/config';
import { ACCOUNT_LIMITS } from '@/features/subscriptions/config/accountLimits.constants';

import type { AccountType } from '@prisma/client';

const PLANS: AccountType[] = ['FREE', 'PRO', 'ENTERPRISE'];

describe('getCashRegistersPerBranchLimit', () => {
  it.each(PLANS)('returns the configured limit for the %s plan', (plan) => {
    expect(getCashRegistersPerBranchLimit(plan)).toBe(ACCOUNT_LIMITS[plan].cashRegistersPerBranch);
  });

  it('gives every plan room for at least the main register', () => {
    for (const plan of PLANS) {
      const limit = getCashRegistersPerBranchLimit(plan);
      expect(Number.isFinite(limit)).toBe(true);
      expect(limit).toBeGreaterThanOrEqual(1);
    }
  });

  it('allows more registers on each bigger plan', () => {
    expect(getCashRegistersPerBranchLimit('PRO')).toBeGreaterThan(getCashRegistersPerBranchLimit('FREE'));
    expect(getCashRegistersPerBranchLimit('ENTERPRISE')).toBeGreaterThan(getCashRegistersPerBranchLimit('PRO'));
  });
});

describe('hasReachedCashRegistersPerBranchLimit', () => {
  it.each(PLANS)('returns true when the count equals the %s limit', (plan) => {
    expect(hasReachedCashRegistersPerBranchLimit(plan, getCashRegistersPerBranchLimit(plan))).toBe(true);
  });

  it.each(PLANS)('returns true when the count is above the %s limit', (plan) => {
    expect(hasReachedCashRegistersPerBranchLimit(plan, getCashRegistersPerBranchLimit(plan) + 1)).toBe(true);
  });

  it.each(PLANS)('returns false when the count is one below the %s limit', (plan) => {
    expect(hasReachedCashRegistersPerBranchLimit(plan, getCashRegistersPerBranchLimit(plan) - 1)).toBe(false);
  });

  it('FREE with only the main register cannot add a second one', () => {
    expect(hasReachedCashRegistersPerBranchLimit('FREE', 1)).toBe(true);
  });

  it('is plan specific: a count that fills FREE is still room on PRO', () => {
    const freeLimit = getCashRegistersPerBranchLimit('FREE');

    expect(hasReachedCashRegistersPerBranchLimit('FREE', freeLimit)).toBe(true);
    expect(hasReachedCashRegistersPerBranchLimit('PRO', freeLimit)).toBe(false);
  });
});
