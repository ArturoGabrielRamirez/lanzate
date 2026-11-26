import { prisma } from '@/features/core';
import type { StoreEmployeePermissions } from '@/features/employees/types/employee.types';
import type { ResolvedNotificationRecipients } from '@/features/notifications/types/notification.types';

export async function resolveNotificationRecipientsData(
  storeId: string,
  options: { permission?: keyof StoreEmployeePermissions; excludeUserId?: string } = {},
): Promise<ResolvedNotificationRecipients | null> {
  const { permission, excludeUserId } = options;

  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { ownerId: true, name: true, subdomain: true },
  });
  if (!store) return null;

  const employeeIds = permission
    ? (
        await prisma.storeEmployee.findMany({
          where: { storeId, is_active: true, [permission]: true },
          select: { userId: true },
        })
      ).map((e) => e.userId)
    : [];

  const recipients = new Set([store.ownerId, ...employeeIds]);
  if (excludeUserId) recipients.delete(excludeUserId);

  return { recipients: Array.from(recipients), storeName: store.name, storeSubdomain: store.subdomain };
}
