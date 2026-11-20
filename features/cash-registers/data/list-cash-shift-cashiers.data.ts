import { getCashierNamesData } from '@/features/cash-registers/data/get-cashier-names.data';
import type { CashShiftCashierOption } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Everyone who ever opened a shift at the store, for the history's cashier
 * filter (spec §6.3), with their display name (null when anonymized).
 */
export async function listCashShiftCashiersData(storeId: string): Promise<CashShiftCashierOption[]> {
  const rows = await prisma.cashShift.findMany({
    where: { storeId },
    distinct: ['openedByUserId'],
    select: { openedByUserId: true },
  });
  if (rows.length === 0) return [];

  const nameById = await getCashierNamesData(rows.map((row) => row.openedByUserId));

  return rows
    .map((row) => ({ userId: row.openedByUserId, name: nameById.get(row.openedByUserId) ?? null }))
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
}
