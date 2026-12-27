/**
 * Get Branch Cash Activity Data Function
 *
 * Active cash registers of a branch and its most recent shifts (newest opened first), for the cash
 * card of the branch detail. Read-only; who may see the shifts is decided by the caller.
 */

import { prisma } from '@/lib/prisma';

export async function getBranchCashActivityData(branchId: string, storeId: string, shiftLimit: number) {
    const [registerCount, shifts] = await Promise.all([
        prisma.cashRegister.count({ where: { branchId, storeId, deletedAt: null } }),
        shiftLimit > 0
            ? prisma.cashShift.findMany({
                  where: { branchId, storeId },
                  orderBy: [{ openedAt: 'desc' }, { id: 'desc' }],
                  take: shiftLimit,
                  select: {
                      id: true,
                      status: true,
                      openedAt: true,
                      closedAt: true,
                      openedByUserId: true,
                      register: { select: { name: true } },
                  },
              })
            : Promise.resolve([]),
    ]);

    return { registerCount, shifts };
}
