import { CASH_ALERT_PERMISSION } from '@/features/cash-registers/constants/cash-registers.constants';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import type { CashAlertContext, CashAlertTarget } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Get Cash Alert Context Data
 *
 * Everything the text of a cash alert needs (spec §4.13): store, register,
 * branch, cashier, the store's cash settings (tolerance, large-expense
 * threshold) and, for the "pase de caja", who closed the shift before this
 * one. Read-only, no lock: the alert goes out after the commit. `null` when
 * the shift or register is not of this store.
 */
export async function getCashAlertContextData(storeId: string, target: CashAlertTarget): Promise<CashAlertContext | null> {
  const shift = target.shiftId
    ? await prisma.cashShift.findFirst({
        where: { id: target.shiftId, storeId },
        select: {
          registerId: true,
          openedByUserId: true,
          previousShiftId: true,
          register: { select: { name: true } },
          branch: { select: { name: true } },
        },
      })
    : null;

  const register = !shift && target.registerId
    ? await prisma.cashRegister.findFirst({
        where: { id: target.registerId, storeId },
        select: { id: true, name: true, branch: { select: { name: true } } },
      })
    : null;

  if (!shift && !register) return null;

  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { name: true, subdomain: true, ownerId: true },
  });
  if (!store) return null;

  const previousShift = shift?.previousShiftId
    ? await prisma.cashShift.findUnique({ where: { id: shift.previousShiftId }, select: { openedByUserId: true } })
    : null;

  const userIds = [shift?.openedByUserId, previousShift?.openedByUserId].filter((id): id is string => !!id);
  const users = userIds.length > 0
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, displayName: true, username: true, isAnonymized: true },
      })
    : [];
  const nameById = new Map(users.map((user) => [user.id, user.isAnonymized ? null : (user.displayName ?? user.username)]));

  // The previous cashier only hears about it while still the owner or an active employee.
  const previousOpenedBy = previousShift?.openedByUserId ?? null;
  const previousIsOwner = !!previousOpenedBy && previousOpenedBy === store.ownerId;
  const previousIsActiveEmployee = previousOpenedBy && !previousIsOwner
    ? (await prisma.storeEmployee.count({ where: { storeId, userId: previousOpenedBy, is_active: true } })) > 0
    : false;
  const previousCashierUserId = previousIsOwner || previousIsActiveEmployee ? previousOpenedBy : null;
  const previousCashierIsSupervisor = previousCashierUserId
    ? previousIsOwner ||
      (await prisma.storeEmployee.count({
        where: { storeId, userId: previousCashierUserId, is_active: true, [CASH_ALERT_PERMISSION]: true },
      })) > 0
    : false;

  const settings = await getStoreCashSettingsData(prisma, storeId);

  return {
    storeName: store.name,
    subdomain: store.subdomain,
    settings,
    registerId: shift?.registerId ?? register!.id,
    registerName: shift?.register.name ?? register!.name,
    branchName: shift?.branch.name ?? register!.branch.name,
    cashierUserId: shift?.openedByUserId ?? null,
    cashierName: shift ? (nameById.get(shift.openedByUserId) ?? null) : null,
    previousCashierUserId,
    previousCashierIsSupervisor,
  };
}
