import type { StoreEmployeePermissions } from '@/features/employees/types/employee.types';
import { createNotificationData, createNotificationEntriesData } from '@/features/notifications/data/create-notification.data';
import { resolveNotificationRecipientsData } from '@/features/notifications/data/resolve-notification-recipients.data';

import type { NotificationType } from '@prisma/client';

interface FireNotificationParams {
  storeId: string;
  type: NotificationType;
  /** Event-specific fields — storeId/storeName are injected automatically, no need to pass them. */
  payload: Record<string, unknown>;
  permission?: keyof StoreEmployeePermissions;
  excludeUserId?: string;
}

/**
 * Fire-and-forget notification fan-out (owner + employees with `permission`,
 * excluding the actor), same convention as fireLog
 * (features/global/utils/fire-log.ts) — a failure here never blocks the
 * business action it's attached to. Resolves storeName once here so call
 * sites don't need an extra query just to display it.
 */
export function fireNotification({ storeId, type, payload, permission, excludeUserId }: FireNotificationParams): void {
  resolveNotificationRecipientsData(storeId, { permission, excludeUserId })
    .then((resolved) => {
      if (!resolved) return;
      const fullPayload = { storeId, storeName: resolved.storeName, storeSubdomain: resolved.storeSubdomain, ...payload };
      return createNotificationEntriesData(resolved.recipients, type, fullPayload, storeId);
    })
    .catch((e) => console.error('[Notification] Failed to create:', e));
}

/** Same fire-and-forget convention, for the case where the recipient is already known (not resolved by permission). */
export function fireNotificationTo(userId: string, type: NotificationType, payload: Record<string, unknown>, storeId?: string): void {
  createNotificationData(userId, type, payload, storeId)
    .catch((e) => console.error('[Notification] Failed to create:', e));
}
