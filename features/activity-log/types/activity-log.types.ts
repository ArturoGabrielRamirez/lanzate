/**
 * Activity Log Types
 *
 * Domain types and component prop types for the activity-log feature.
 * Includes the data shape returned by the data function, input/result
 * types for fetching, and prop types for all UI components.
 */

import type { ActivityLog } from '@prisma/client';

// ---------------------------------------------------------------------------
// Data layer types
// ---------------------------------------------------------------------------

/**
 * Single activity log entry with its related user.
 * Returned by getActivityLogsData and consumed by UI components.
 *
 * Note: The User model exposes `email` and `username` (no `name` or `image`
 * fields exist in the current schema). Components should use `username` as
 * the display name and derive an avatar fallback from it.
 */
export interface ActivityLogEntry extends ActivityLog {
  user: {
    email: string;
    username: string;
  };
}

/**
 * Input for the getActivityLogsData function and getActivityLogsAction.
 */
export interface GetActivityLogsInput {
  storeId: string;
  entityType?: string;
  dateFrom?: string;
  dateTo?: string;
  limit: number;
  cursor?: string;
}

/**
 * Result returned by getActivityLogsData.
 * nextCursor is null when there are no more pages.
 */
export interface GetActivityLogsResult {
  entries: ActivityLogEntry[];
  nextCursor: string | null;
}

// ---------------------------------------------------------------------------
// Parsed URL params
// ---------------------------------------------------------------------------

/**
 * Shape returned by parseActivityLogParams after safe-parsing URL search params.
 */
export interface ParsedActivityLogParams {
  entityType: string;
  dateFrom: string;
  dateTo: string;
  limit: number;
}

// ---------------------------------------------------------------------------
// Component prop types
// ---------------------------------------------------------------------------

/**
 * Raw URL search params shape used by server components.
 */
export type RawActivityLogSearchParams = Record<string, string | string[] | undefined>;

/**
 * Props for ActivityLogFetcher (async Server Component).
 * Receives searchParams from the page and fetches initial data.
 */
export interface ActivityLogFetcherProps {
  storeId: string;
  subdomain: string;
  searchParams: RawActivityLogSearchParams;
}

/**
 * Props for ActivityLogContainer (Client Component).
 * Receives initial data from the Fetcher and owns nuqs filter + pagination state.
 */
export interface ActivityLogContainerProps {
  initialEntries: ActivityLogEntry[];
  initialNextCursor: string | null;
  storeId: string;
  subdomain: string;
}

/**
 * Props for ActivityLogEntryCard (presentational component).
 * Displays a single activity log entry row.
 */
export interface ActivityLogEntryCardProps {
  entry: ActivityLogEntry;
}

/**
 * Props for ActivityLogSkeleton (loading placeholder component).
 * Optionally accepts a count to control how many skeleton rows are shown.
 */
export interface ActivityLogSkeletonProps {
  count?: number;
}
