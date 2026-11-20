import type { MyCashShiftStatus } from '@/features/cash-registers/types/cash-registers.types';

import type { CashRegisterMode } from '@prisma/client';

/**
 * Whether the POS should wait before showing the sale screen: the shift is
 * still loading and this store was last seen in "Obligatorio", so the answer
 * may well be "Para vender, abrí una caja" (stage 20 manual test). Any other
 * store (never seen, "Sin cajas", "Opcional") shows the sale screen right
 * away, as before: the server applies the mode anyway.
 */
export function isCashShiftSaleGatePending(
  status: MyCashShiftStatus,
  rememberedMode: CashRegisterMode | null,
): boolean {
  return status === 'loading' && rememberedMode === 'REQUIRED';
}
