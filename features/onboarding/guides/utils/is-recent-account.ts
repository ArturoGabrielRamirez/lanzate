import { GUIDE_NEW_ACCOUNT_WINDOW_MS } from '@/features/onboarding/guides/constants/guide-ids.constants';

/** True when the account was created less than 14 days ago. An unreadable date counts as not recent. */
export function isRecentAccount(createdAt: Date | string | null | undefined, now: number = Date.now()): boolean {
  if (!createdAt) return false;
  const created = new Date(createdAt).getTime();
  return Number.isFinite(created) && now - created < GUIDE_NEW_ACCOUNT_WINDOW_MS;
}
