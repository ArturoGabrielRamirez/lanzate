import type { PosCashShiftSeed } from '@/features/cash-registers/types/cash-registers.types'
import type { PosStoreDataState } from '@/features/sales/types/pos-startup.types'

/**
 * Resolve POS Cash Shift Seed
 *
 * What the startup tells the shift hook to start from, for the store the POS is on (fast-load spec
 * 6.1, table of the seed):
 * - no store: no seed (the hook stays `unavailable`);
 * - the data of that store has not arrived (startup or store change in progress, or the data is of
 *   another store): `'pending'`, the hook waits and asks nothing;
 * - it arrived: the shift part's answer; if that part failed, or the whole store data failed
 *   (no access, no connection), `result: null` so the hook takes its failure path and the sale gate
 *   never stays closed for ever.
 */
export function resolvePosCashShiftSeed(
  storeId: string | undefined,
  storeData: PosStoreDataState | null,
): PosCashShiftSeed | undefined {
  if (!storeId) return undefined
  if (!storeData || storeData.storeId !== storeId || storeData.status === 'loading') return 'pending'
  if (storeData.status === 'error') return { storeId, result: null, askedReference: null }
  return { storeId, ...storeData.shiftSeed }
}
