'use server';

/**
 * Get Activity Logs Server Action
 *
 * Fetches paginated activity logs for a store with optional filtering
 * and cursor-based load-more pagination.
 *
 * Flow:
 * 1. requireAuth → verify authenticated session
 * 2. Validate input with Yup schema
 * 3. Delegate to getActivityLogsData
 * 4. Return formatted success response
 *
 * @param input - storeId, optional filters, pagination params
 * @returns ServerResponse with GetActivityLogsResult or error
 *
 * @example
 * ```tsx
 * const result = await getActivityLogsAction({
 *   storeId: 'store-id',
 *   limit: 25,
 *   entityType: 'ORDER',
 * });
 * if (!result.hasError && result.payload) {
 *   console.log('Entries:', result.payload.entries);
 *   console.log('Next cursor:', result.payload.nextCursor);
 * }
 * ```
 */

import { getActivityLogsData } from '@/features/activity-log/data';
import { getActivityLogsSchema } from '@/features/activity-log/schemas/get-activity-logs.schema';
import type { GetActivityLogsInput, GetActivityLogsResult } from '@/features/activity-log/types';
import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function getActivityLogsAction(input: GetActivityLogsInput) {
  return actionWrapper<GetActivityLogsResult>(async () => {
    await requireAuth('activity-log.errors.notAuthenticated');

    await getActivityLogsSchema.validate(input, { abortEarly: true });

    const result = await getActivityLogsData(input);

    return formatSuccess('activity-log.success.fetched', result);
  });
}
