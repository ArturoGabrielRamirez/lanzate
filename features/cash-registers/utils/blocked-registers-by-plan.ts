import type { PlanLimitedRegister } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Blocked Registers By Plan
 *
 * After a plan downgrade, the registers over the plan's per-branch limit are
 * "bloqueadas por el plan" (spec §4.2): computed on the fly, no column. Per
 * branch, the active registers sorted by creation (oldest first, id as the
 * tie-break); the ones past the limit are blocked. A blocked register can't
 * open a shift; a shift already open on it can still be closed.
 *
 * Pure. Pass only active registers (deletedAt null).
 *
 * @returns The ids of the blocked registers.
 */
export function blockedRegistersByPlan(
  registers: readonly PlanLimitedRegister[],
  limitPerBranch: number,
): Set<string> {
  const byBranch = new Map<string, PlanLimitedRegister[]>();
  for (const register of registers) {
    const list = byBranch.get(register.branchId) ?? [];
    list.push(register);
    byBranch.set(register.branchId, list);
  }

  const blocked = new Set<string>();
  for (const list of byBranch.values()) {
    const sorted = [...list].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
    );
    for (const register of sorted.slice(Math.max(limitPerBranch, 0))) {
      blocked.add(register.id);
    }
  }
  return blocked;
}
