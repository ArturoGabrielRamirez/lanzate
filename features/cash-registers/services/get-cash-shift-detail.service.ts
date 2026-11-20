import { getCashShiftDetailData } from '@/features/cash-registers/data/get-cash-shift-detail.data';
import type { CashShiftDetail } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Get Cash Shift Detail Service
 *
 * Who may read a shift's detail (spec §7, §6.3; requirements §11): only a
 * supervisor — the owner or `can_supervise_cash_registers` — and then any
 * shift of the store, open or closed.
 *
 * ✅ Horacio (2026-11-14, stage 13 code review 1, question 1, option (c)):
 * nobody else sees it, not even the cashier of their own open shift. Under a
 * blind close the detail's payments, split by method, would let them rebuild
 * the expected the close hides (§4.4). The cashier has the POS while the
 * shift is open and the closing ticket once it is closed.
 *
 * Answers `null` when the shift isn't of this store or the viewer may not
 * read it: the page answers "not found" either way, so a cashier can't tell
 * a shift from one that doesn't exist.
 */
export async function getCashShiftDetailService(input: {
  shiftId: string;
  storeId: string;
  viewerIsSupervisor: boolean;
}): Promise<CashShiftDetail | null> {
  if (!input.viewerIsSupervisor) return null;
  return getCashShiftDetailData(input.shiftId, input.storeId);
}
