import type { EmployeeActivitySummary } from '@/features/employees/types';
import { ACTIVITY_ACTIONS } from '@/features/global/constants/activity-log.constants';
import { prisma } from '@/lib/prisma';

export async function getEmployeeActivitySummariesData(
  storeId: string,
  userIds: string[],
): Promise<Record<string, EmployeeActivitySummary>> {
  if (userIds.length === 0) return {};

  const [logins, shifts] = await Promise.all([
    prisma.activityLog.findMany({
      where: {
        storeId,
        userId: { in: userIds },
        action: ACTIVITY_ACTIONS.USER_LOGIN,
      },
      orderBy: { createdAt: 'desc' },
      take: 1000,
      select: { userId: true, createdAt: true },
    }),
    prisma.cashShift.findMany({
      where: {
        storeId,
        openedByUserId: { in: userIds },
      },
      orderBy: { openedAt: 'desc' },
      take: 1000,
      select: {
        id: true,
        openedByUserId: true,
        openedAt: true,
        closedAt: true,
        status: true,
        register: { select: { name: true } },
        branch: { select: { name: true } },
      },
    }),
  ]);

  const lastLoginByUser = new Map(logins.map((login) => [login.userId, login.createdAt]));
  const shiftsByUser = new Map<string, EmployeeActivitySummary['recentShifts']>();

  for (const shift of shifts) {
    const current = shiftsByUser.get(shift.openedByUserId) ?? [];
    if (current.length >= 3) continue;
    current.push({
      id: shift.id,
      registerName: shift.register.name,
      branchName: shift.branch.name,
      openedAt: shift.openedAt,
      closedAt: shift.closedAt,
      status: shift.status,
    });
    shiftsByUser.set(shift.openedByUserId, current);
  }

  return Object.fromEntries(
    userIds.map((userId) => [
      userId,
      {
        lastLoginAt: lastLoginByUser.get(userId) ?? null,
        recentShifts: shiftsByUser.get(userId) ?? [],
      },
    ]),
  );
}
