import type { AccountNotificationType } from '@prisma/client';

export interface AccountNotificationItem {
  id: string;
  type: AccountNotificationType;
  payload: Record<string, unknown>;
  readAt: Date | null;
  createdAt: Date;
}

export interface AccountNotificationsData {
  unreadCount: number;
  items: AccountNotificationItem[];
}

export interface AccountNotificationBellProps {
  data: AccountNotificationsData;
}
