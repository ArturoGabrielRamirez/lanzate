import type { GetMyCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Whether the POS cannot sell with this shift answer (spec §6.1): "Obligatorio",
 * no open shift, and not the owner (only the owner sells "sin caja", §4.0).
 * Unknown (null) never blocks: the server applies the mode anyway.
 */
export function isCashShiftSaleBlocked(data: GetMyCashShiftResult | null | undefined): boolean {
  return !!data && data.settings.mode === 'REQUIRED' && !data.shift && !data.isOwner;
}
