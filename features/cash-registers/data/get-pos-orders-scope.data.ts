import { CashRegisterMode, CashShiftStatus } from '@prisma/client';

import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import type { PosOrdersScope } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { prisma } from '@/lib/prisma';

const STORE_SCOPE: PosOrdersScope = { kind: 'store' };

/**
 * Get POS Orders Scope Data
 *
 * Which orders the POS's "últimas ventas" (drawer and widget) show to this
 * person (spec §6.1, S1, requirements §13.4). Decided here, from the viewer's
 * own open shift — never from a shift id sent by the screen:
 * - outside the release flag: the whole store, without a single cash query;
 * - in "Sin cajas", or without an open shift of this person: the whole store;
 * - with an open shift: that shift.
 *
 * Read-only, no lock: a list that is a second behind a close is harmless.
 */
export async function getPosOrdersScopeData(storeId: string, userId: string): Promise<PosOrdersScope> {
  if (!isCashRegistersAvailable(storeId)) return STORE_SCOPE;

  const [settings, shift] = await Promise.all([
    getStoreCashSettingsData(prisma, storeId),
    prisma.cashShift.findFirst({
      where: { storeId, openedByUserId: userId, status: CashShiftStatus.OPEN },
      select: { id: true, openedAt: true },
    }),
  ]);

  if (settings.mode === CashRegisterMode.DISABLED || !shift) return STORE_SCOPE;
  return { kind: 'shift', shiftId: shift.id, cashierUserId: userId, openedAt: shift.openedAt };
}
