import type { PickPosBranchInput, PosBranch } from '@/features/sales/types/pos.types'

/**
 * localStorage key of the branch the POS remembers for one person at one
 * store (cash registers spec §6.1, R-12): `pos:lastBranch:<userId>:<storeId>`.
 */
export function buildPosLastBranchKey(userId: string, storeId: string): string {
  return `pos:lastBranch:${userId}:${storeId}`
}

/** The remembered branch id, or null (no person, nothing saved, storage unavailable). */
export function readRememberedPosBranchId(userId: string | null, storeId: string): string | null {
  if (!userId) return null
  try {
    return window.localStorage.getItem(buildPosLastBranchKey(userId, storeId)) || null
  } catch {
    return null
  }
}

/** Remembers the branch the person picked; a storage failure (private mode, full) is ignored. */
export function rememberPosBranchId(userId: string | null, storeId: string, branchId: string): void {
  if (!userId) return
  try {
    window.localStorage.setItem(buildPosLastBranchKey(userId, storeId), branchId)
  } catch {
    // Remembering is a convenience: without storage the POS falls back to the main branch
  }
}

/**
 * Pick POS Branch
 *
 * Which branch the POS sells from, among the store's active branches (the
 * list the selector already loads, so an archived branch is never picked):
 * 1. the open shift's branch — the sale must be made there (§4.0, `CASH_SHIFT_OTHER_BRANCH`);
 * 2. the branch already selected on this screen (the selector remounts when
 *    the POS goes fullscreen; the choice must survive it);
 * 3. the remembered one for this person and store;
 * 4. the main branch, else the first.
 * Each candidate counts only if it is in `branches`.
 */
export function pickPosBranch({
  branches,
  shiftBranchId,
  currentBranchId,
  rememberedBranchId,
}: PickPosBranchInput): PosBranch | null {
  const find = (id: string | null | undefined) => (id ? branches.find((b) => b.id === id) ?? null : null)
  return (
    find(shiftBranchId) ??
    find(currentBranchId) ??
    find(rememberedBranchId) ??
    branches.find((b) => b.isMain) ??
    branches[0] ??
    null
  )
}
