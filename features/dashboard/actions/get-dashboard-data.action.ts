'use server';

import { AccountType } from '@prisma/client';

import { isNewUser, requireAuth } from '@/features/auth/utils';
import { DASHBOARD_ERROR_MESSAGES, DASHBOARD_SUCCESS_MESSAGES } from '@/features/dashboard/constants';
import { countUserStores } from '@/features/dashboard/data/count-user-stores.data';
import { getUserDashboardData } from '@/features/dashboard/data/get-user-dashboard-data.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getUserSubscriptionData } from '@/features/subscriptions/data';

/**
 * Get Dashboard Data Server Action
 *
 * Fetches the current authenticated user's dashboard data including:
 * - User information from Supabase
 * - User database record
 * - User's stores count
 * - User's account type from their subscription
 *
 * Flow:
 * 1. Check authentication via Supabase
 * 2. Fetch user database record via getUserDashboardData
 * 3. Fetch subscription to determine account type
 * 4. Return combined user metadata and stores count
 *
 * @returns ServerResponse with user data and stores count
 *
 * @example
 * ```tsx
 * const result = await getDashboardDataAction();
 * if (!result.hasError) {
 *   console.log(result.payload.userName);
 *   console.log(result.payload.storesCount);
 * }
 * ```
 */
export async function getDashboardDataAction() {
  return actionWrapper(async () => {
    const { authUser: user, dbUser } = await requireAuth(DASHBOARD_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const userData = await getUserDashboardData(user.id);

    const subscription = await getUserSubscriptionData(dbUser.id);
    const accountType = subscription?.accountType ?? AccountType.FREE;

    const userName = dbUser.displayName || user.user_metadata?.name || user.user_metadata?.full_name || null;
    const userEmail = user.email || 'User';
    // Same stores the grid shows (owned + employee, not closed): the page uses
    // it to pick the right loading skeleton before the grid has loaded.
    const storesCount = await countUserStores(dbUser.id);
    const isNewUserFlag = isNewUser(dbUser.createdAt);

    return formatSuccess(DASHBOARD_SUCCESS_MESSAGES.DATA_FETCHED, {
      userName,
      userEmail,
      storesCount,
      accountType,
      userExists: !!userData,
      isNewUser: isNewUserFlag,
    });
  });
}
