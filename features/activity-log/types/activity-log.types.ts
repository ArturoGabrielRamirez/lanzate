/**
 * Activity Log Types
 *
 * Domain types and component prop types for the activity-log feature.
 * Includes the data shape returned by the data function, input/result
 * types for fetching, and prop types for all UI components.
 */

import type { ActivityLog } from '@prisma/client';
import type { ReactNode } from 'react';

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
    isAnonymized: boolean;
  };
  /** Readable name of the entity ("#0023", a product name…), or null when unknown. */
  entityName: string | null;
}

/**
 * Input for the getActivityLogsData function and getActivityLogsAction.
 *
 * The `storeId` and `userId` fields are mutually exclusive scope selectors:
 * - Provide `storeId` to scope the query to a specific store's activity log.
 * - Provide `userId` to scope the query to a specific user's activity log.
 * - Existing callers that provide only `storeId` continue to work unchanged.
 *
 * The optional `visibilityScope` parameter controls which action types are
 * returned when querying by `userId`:
 * - `'owner'`  → all action types (full history for the profile owner)
 * - `'public'` → only social/purchase action types (for non-owner viewers)
 */
export interface GetActivityLogsInput {
  storeId?: string;
  /** Optional user ID for user-scoped activity log queries on the public profile. */
  userId?: string;
  /** Controls which action types are returned for user-scoped queries. */
  visibilityScope?: 'owner' | 'public';
  search?: string;
  entityType?: string;
  dateFrom?: string;
  dateTo?: string;
  page: number;
  pageSize: number;
}

/**
 * Result returned by getActivityLogsData.
 * total is the count of all matching entries (ignoring pagination).
 */
export interface GetActivityLogsResult {
  entries: ActivityLogEntry[];
  total: number;
}

// ---------------------------------------------------------------------------
// Parsed URL params
// ---------------------------------------------------------------------------

/**
 * Shape returned by parseActivityLogParams after safe-parsing URL search params.
 */
export interface ParsedActivityLogParams {
  search: string;
  entityType: string;
  dateFrom: string;
  dateTo: string;
  page: number;
  pageSize: number;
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
 * Receives the page the server read (and clamped) from the Fetcher; the footer writes the URL.
 */
export interface ActivityLogContainerProps {
  initialEntries: ActivityLogEntry[];
  initialTotal: number;
  /** Effective page the server read. */
  page: number;
  /** Effective page size the server read (one of the footer's options). */
  pageSize: number;
  subdomain: string;
}

/**
 * Props for ActivityLogCardRow (presentational component).
 * Displays a single activity log entry as a grid row.
 */
export interface ActivityLogEntryCardProps {
  entry: ActivityLogEntry;
  subdomain: string;
}

export interface ActivityLogEntryCardDefaultProps {
  entry: ActivityLogEntry;
  /**
   * The store whose admin screens the "view detail" link opens. Without it the card has no link: the
   * public profile shows activity from many stores to visitors who cannot open any admin screen.
   */
  subdomain?: string;
}

export interface ActivityLogFiltersProps {
  /** Controls at the right end of the toolbar (the export button). */
  trailing?: ReactNode;
}

export interface HistoryPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}
