/**
 * Get Branch Cash Summary Service
 *
 * What the cash card of the branch detail shows: how the store works with cash registers (the mode,
 * which already applies the release flag), the registers of this branch and, only for who may see
 * them, its last shifts with the cashier's name.
 */

import { getCashierNamesData } from '@/features/cash-registers/data/get-cashier-names.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { BRANCH_CASH_SHIFTS_LIMIT } from '@/features/stores/constants';
import { getBranchCashActivityData } from '@/features/stores/data/get-branch-cash-activity.data';
import type { BranchCashSummary } from '@/features/stores/types/branch-detail.types';
import { prisma } from '@/lib/prisma';

export async function getBranchCashSummaryService(
    branchId: string,
    storeId: string,
    includeShifts: boolean,
): Promise<BranchCashSummary> {
    const [settings, activity] = await Promise.all([
        getStoreCashSettingsData(prisma, storeId),
        getBranchCashActivityData(branchId, storeId, includeShifts ? BRANCH_CASH_SHIFTS_LIMIT : 0),
    ]);
    const cashierNames = await getCashierNamesData(activity.shifts.map((shift) => shift.openedByUserId));

    return {
        mode: settings.mode,
        registerCount: activity.registerCount,
        shifts: activity.shifts.map((shift) => ({
            id: shift.id,
            status: shift.status,
            openedAt: shift.openedAt,
            closedAt: shift.closedAt,
            registerName: shift.register.name,
            cashierName: cashierNames.get(shift.openedByUserId) ?? null,
        })),
    };
}
