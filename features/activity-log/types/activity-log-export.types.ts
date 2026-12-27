import type { ACTIVITY_LOG_CSV_COLUMNS } from '@/features/activity-log/constants/activity-log-export.constants';
import type { ActivityLogEntry } from '@/features/activity-log/types/activity-log.types';

/** The filters the history list has on screen (what the CSV export reads with). */
export interface ActivityLogFilters {
  search?: string;
  entityType?: string;
  dateFrom?: string;
  dateTo?: string;
}

export type ActivityLogCsvColumn = (typeof ACTIVITY_LOG_CSV_COLUMNS)[number];

/**
 * Translator of the `activityLog` messages, with keys relative to that namespace
 * (`actions.ORDER_CREATED`, `fields.name`...). The hook and the export both adapt their own to it.
 */
export interface ActivityLogTranslator {
  t: (key: string, values?: Record<string, string | number>) => string;
  has: (key: string) => boolean;
}

/** The page of activity entries a URL asks for, already read (and clamped) on the server. */
export interface LoadedActivityLogPage {
  entries: ActivityLogEntry[];
  total: number;
  /** Effective page: the asked one, or the last when it was past the end. */
  page: number;
  pageSize: number;
}

export interface ActivityLogFooterProps {
  total: number;
  /** Effective page the server read. */
  page: number;
  /** Effective page size the server read (one of the footer's options). */
  pageSize: number;
}

export interface ActivityLogExportButtonProps {
  storeId: string;
}

export interface ActivityLogSkeletonProps {
  /** Draw the toolbar slots too (the route's loading state); off inside the page, whose toolbar is already there. */
  toolbar?: boolean;
}
