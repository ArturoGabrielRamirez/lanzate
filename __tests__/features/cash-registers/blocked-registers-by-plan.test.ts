/**
 * blockedRegistersByPlan — spec §4.2
 *
 * Per branch, the registers past the plan's per-branch limit are "bloqueadas
 * por el plan": oldest-first, the newest ones over the limit are blocked.
 */

import { describe, it, expect } from 'bun:test';

import type { PlanLimitedRegister } from '@/features/cash-registers/types/cash-registers.types';
import { blockedRegistersByPlan } from '@/features/cash-registers/utils/blocked-registers-by-plan';

function register(id: string, branchId: string, createdAt: string): PlanLimitedRegister {
  return { id, branchId, createdAt: new Date(createdAt) };
}

describe('blockedRegistersByPlan', () => {
  it('FREE (limit 1) with 2 registers on the same branch blocks the newest one', () => {
    const registers = [
      register('r-old', 'branch-1', '2026-01-01T00:00:00Z'),
      register('r-new', 'branch-1', '2026-02-01T00:00:00Z'),
    ];

    const blocked = blockedRegistersByPlan(registers, 1);

    expect(blocked).toEqual(new Set(['r-new']));
  });

  it('does not block anything when under the limit', () => {
    const registers = [register('r1', 'branch-1', '2026-01-01T00:00:00Z')];

    const blocked = blockedRegistersByPlan(registers, 1);

    expect(blocked.size).toBe(0);
  });

  it('a limit of 0 blocks every register of the branch', () => {
    const registers = [
      register('r1', 'branch-1', '2026-01-01T00:00:00Z'),
      register('r2', 'branch-1', '2026-01-02T00:00:00Z'),
    ];

    const blocked = blockedRegistersByPlan(registers, 0);

    expect(blocked).toEqual(new Set(['r1', 'r2']));
  });

  it('breaks a createdAt tie by id (the seed fills them all with the same now())', () => {
    const sameInstant = '2026-01-01T00:00:00Z';
    const registers = [
      register('r-b', 'branch-1', sameInstant),
      register('r-a', 'branch-1', sameInstant),
    ];

    // Sorted by id as tie-break: 'r-a' is kept, 'r-b' is blocked.
    const blocked = blockedRegistersByPlan(registers, 1);

    expect(blocked).toEqual(new Set(['r-b']));
  });

  it('limits are per branch: a branch under its limit is untouched by another branch over its own', () => {
    const registers = [
      register('b1-r1', 'branch-1', '2026-01-01T00:00:00Z'),
      register('b2-r1', 'branch-2', '2026-01-01T00:00:00Z'),
      register('b2-r2', 'branch-2', '2026-01-02T00:00:00Z'),
    ];

    const blocked = blockedRegistersByPlan(registers, 1);

    expect(blocked).toEqual(new Set(['b2-r2']));
  });
});
