import { ensureMainCashRegisterData } from '@/features/cash-registers/data/ensure-main-cash-register.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { listStoreCashRegistersData } from '@/features/cash-registers/data/list-store-cash-registers.data';
import type { CashRegistersScreenData } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Get Cash Registers Screen Data
 *
 * Everything `operations/cash-registers` renders (spec §6.3): the store's
 * cash settings, its active branches (main first) and every active register
 * with its status and, when in use, the cashier's name.
 *
 * Read-only in the normal case. The one write is the safety net of spec §4.2:
 * an active branch with no active register (created by old code between the
 * migration and the deploy) gets its "Caja principal" through
 * `ensureMainCashRegisterData`, which is idempotent and takes its own locks.
 * It only runs for branches that are actually missing one, and a failure there
 * never breaks the screen: the branch just shows without registers.
 *
 * The caller has already checked the release flag and the viewer's permission
 * (spec §7). `viewerIsSupervisor` is passed through for the blind-close rule
 * of `listStoreCashRegistersData`.
 */
export async function getCashRegistersScreenData(storeId: string, viewerIsSupervisor: boolean): Promise<CashRegistersScreenData> {
  const [settings, branches] = await Promise.all([
    getStoreCashSettingsData(prisma, storeId),
    prisma.branch.findMany({
      where: { storeId, deletedAt: null },
      select: { id: true, name: true, isMain: true },
      orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
    }),
  ]);

  let registers = await listStoreCashRegistersData(storeId, viewerIsSupervisor);

  const branchesWithRegister = new Set(registers.map((register) => register.branchId));
  const branchesWithoutRegister = branches.filter((branch) => !branchesWithRegister.has(branch.id));
  if (branchesWithoutRegister.length > 0) {
    for (const branch of branchesWithoutRegister) {
      try {
        await ensureMainCashRegisterData(storeId, branch.id);
      } catch (error) {
        console.error('[cash-registers] could not ensure the main register of a branch', { storeId, branchId: branch.id, error });
      }
    }
    registers = await listStoreCashRegistersData(storeId, viewerIsSupervisor);
  }

  const cashierIds = [...new Set(registers.flatMap((register) => (register.openShift ? [register.openShift.openedByUserId] : [])))];
  const cashiers = cashierIds.length > 0
    ? await prisma.user.findMany({
        where: { id: { in: cashierIds } },
        select: { id: true, displayName: true, username: true, isAnonymized: true },
      })
    : [];
  const cashierNameById = new Map(
    cashiers.map((user) => [user.id, user.isAnonymized ? null : (user.displayName ?? user.username)]),
  );

  return {
    settings,
    branches,
    registers: registers.map((register) => ({
      ...register,
      cashierName: register.openShift ? (cashierNameById.get(register.openShift.openedByUserId) ?? null) : null,
    })),
  };
}
