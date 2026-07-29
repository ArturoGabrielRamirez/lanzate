/**
 * Unit tests for employee-related account limit utilities.
 *
 * Tests the pure limit-checking functions for the employeesPerStore limit
 * without hitting any database or external services.
 */
import { describe, expect, it } from 'vitest';

import {
  getEmployeesPerStoreLimit,
  hasReachedEmployeesPerStoreLimit,
} from '@/features/subscriptions/config/accountLimits.utils';

describe('getEmployeesPerStoreLimit', () => {
  it('returns 1 for FREE plan', () => {
    expect(getEmployeesPerStoreLimit('FREE')).toBe(1);
  });

  it('returns Infinity for PRO plan', () => {
    expect(getEmployeesPerStoreLimit('PRO')).toBe(Infinity);
  });

  it('returns Infinity for ENTERPRISE plan', () => {
    expect(getEmployeesPerStoreLimit('ENTERPRISE')).toBe(Infinity);
  });
});

describe('hasReachedEmployeesPerStoreLimit', () => {
  it('returns true when count equals FREE limit (1)', () => {
    expect(hasReachedEmployeesPerStoreLimit('FREE', 1)).toBe(true);
  });

  it('returns false for PRO plan regardless of count', () => {
    expect(hasReachedEmployeesPerStoreLimit('PRO', 100)).toBe(false);
    expect(hasReachedEmployeesPerStoreLimit('PRO', 0)).toBe(false);
  });

  it('returns false when count is below FREE limit', () => {
    expect(hasReachedEmployeesPerStoreLimit('FREE', 0)).toBe(false);
  });
});
