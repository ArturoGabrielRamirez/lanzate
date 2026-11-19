import type { PickPosStoreInput, PosStore } from '@/features/sales/types/pos.types'

/**
 * localStorage key of the store the POS remembers for one person:
 * `pos:lastStore:<userId>`. Same idea as the remembered branch
 * (pos-branch-memory.ts, R-12): opening the POS on the store the person used
 * last, not on whichever comes first (stage 20 manual test: it always opened
 * on a real store of the shared database).
 */
export function buildPosLastStoreKey(userId: string): string {
  return `pos:lastStore:${userId}`
}

/** The remembered store id, or null (no person, nothing saved, storage unavailable). */
export function readRememberedPosStoreId(userId: string | null): string | null {
  if (!userId) return null
  try {
    return window.localStorage.getItem(buildPosLastStoreKey(userId)) || null
  } catch {
    return null
  }
}

/** Remembers the store the person is selling in; a storage failure (private mode, full) is ignored. */
export function rememberPosStoreId(userId: string | null, storeId: string): void {
  if (!userId) return
  try {
    window.localStorage.setItem(buildPosLastStoreKey(userId), storeId)
  } catch {
    // Remembering is a convenience: without storage the POS opens on the first store
  }
}

/**
 * Pick POS Store
 *
 * Which store the POS sells in, among the person's POS stores:
 * 1. the store already selected on this screen (the selector remounts when
 *    the POS goes fullscreen; the choice must survive it);
 * 2. the remembered one for this person;
 * 3. the first one.
 * Each candidate counts only if it is in `stores` (a store the person lost
 * access to, or that was closed, is never picked).
 */
export function pickPosStore({ stores, currentStoreId, rememberedStoreId }: PickPosStoreInput): PosStore | null {
  const find = (id: string | null | undefined) => (id ? stores.find((s) => s.id === id) ?? null : null)
  return find(currentStoreId) ?? find(rememberedStoreId) ?? stores[0] ?? null
}
