import { CASH_ALERT_PERMISSION } from '@/features/cash-registers/constants/cash-registers.constants';
import type { CashAlertEmailRecipient } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * List Cash Alert Email Recipients Data
 *
 * The owner and the active employees with "Supervisar cajas" (spec §4.13: who
 * gets the closing receipt by mail), with their mailbox. Anonymized users are
 * left out: their address is gone. One entry per person.
 */
export async function listCashAlertEmailRecipientsData(storeId: string): Promise<CashAlertEmailRecipient[]> {
  const store = await prisma.store.findUnique({ where: { id: storeId }, select: { ownerId: true } });
  if (!store) return [];

  const supervisors = await prisma.storeEmployee.findMany({
    where: { storeId, is_active: true, [CASH_ALERT_PERMISSION]: true },
    select: { userId: true },
  });

  const userIds = [...new Set([store.ownerId, ...supervisors.map((employee) => employee.userId)])];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds }, isAnonymized: false },
    select: { id: true, email: true, displayName: true, username: true },
  });

  return users.map((user) => ({ userId: user.id, email: user.email, name: user.displayName ?? user.username }));
}
