import { INVITATION_EXPIRING_SOON_DAYS } from '@/features/employees/constants/employees-banner.constants';
import type { EmployeesBannerTranslate } from '@/features/employees/types/employees-banner.types';
import type { ListBannerSpec } from '@/features/global/types/list-banner.types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Without a translator the keys themselves are the texts (enough to know which banner it is). */
const keyAsText: EmployeesBannerTranslate = (key) => key;

/**
 * The notice above the employees list: how many pending invitations expire within the next
 * {@link INVITATION_EXPIRING_SOON_DAYS} days. Already expired ones are not counted. Nothing when
 * there are none. `t` is the translator of `store.employees`.
 */
export function buildEmployeesBanner(
  invitations: { expiresAt: Date }[],
  now: Date = new Date(),
  t: EmployeesBannerTranslate = keyAsText,
): ListBannerSpec | null {
  const limit = now.getTime() + INVITATION_EXPIRING_SOON_DAYS * DAY_MS;
  const count = invitations.filter((invitation) => {
    const expiresAt = new Date(invitation.expiresAt).getTime();
    return expiresAt > now.getTime() && expiresAt <= limit;
  }).length;

  if (count === 0) return null;

  const values = { count, days: INVITATION_EXPIRING_SOON_DAYS };
  return {
    variant: 'info',
    title: t('bannerExpiringTitle', values),
    message: t('bannerExpiringMessage', values),
  };
}
