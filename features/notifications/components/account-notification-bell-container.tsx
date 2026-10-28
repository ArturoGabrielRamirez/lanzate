import { requireAuth } from '@/features/auth/utils';
import { AccountNotificationBell } from '@/features/notifications/components/account-notification-bell';
import { getNotificationsData } from '@/features/notifications/data/get-notifications.data';

export async function AccountNotificationBellContainer() {
  const { dbUser } = await requireAuth().catch(() => ({ dbUser: null }));

  if (!dbUser) return null;

  const data = await getNotificationsData(dbUser.id);

  return (
    <>
      <span className="h-4 w-px bg-border/60 shrink-0" aria-hidden="true" />
      <AccountNotificationBell data={data} />
    </>
  );
}
