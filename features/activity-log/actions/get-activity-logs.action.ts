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

import * as yup from 'yup';

import { requireAuth } from '@/features/auth/utils';
import { getActivityLogsData } from '@/features/activity-log/data';
import type { GetActivityLogsInput, GetActivityLogsResult } from '@/features/activity-log/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

const getActivityLogsSchema = yup.object({
  storeId: yup.string().required('Store ID is required'),
  entityType: yup.string().optional(),
  dateFrom: yup.string().optional(),
  dateTo: yup.string().optional(),
  limit: yup.number().integer().positive().required('Limit is required'),
  cursor: yup.string().optional(),
});

export async function getActivityLogsAction(input: GetActivityLogsInput) {
  return actionWrapper<GetActivityLogsResult>(async () => {
    await requireAuth('activity-log.errors.notAuthenticated');

    await getActivityLogsSchema.validate(input, { abortEarly: true });

    const result = await getActivityLogsData(input);

    return formatSuccess('activity-log.success.fetched', result);
  });
}
