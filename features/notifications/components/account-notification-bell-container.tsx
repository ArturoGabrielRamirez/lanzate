import { requireAuth } from '@/features/auth/utils';
import { AccountNotificationBell } from '@/features/notifications/components/account-notification-bell';
import { getAccountNotificationsData } from '@/features/notifications/data/get-account-notifications.data';

export async function AccountNotificationBellContainer() {
  const { dbUser } = await requireAuth().catch(() => ({ dbUser: null }));

  if (!dbUser) return null;

  const data = await getAccountNotificationsData(dbUser.id);

  return <AccountNotificationBell data={data} />;
}
