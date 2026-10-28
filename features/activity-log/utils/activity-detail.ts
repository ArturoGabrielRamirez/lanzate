import { LEGACY_DETAIL_KEYS } from '@/features/activity-log/constants/activity-log-ui.constants';
import type { ActivityDetail } from '@/features/global/types/activity-log.types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads the readable entity name stored in `metadata.entityLabel`, if any. */
export function getStoredEntityName(metadata: unknown): string | null {
  return isRecord(metadata) && typeof metadata.entityLabel === 'string' ? metadata.entityLabel : null;
}

/**
 * Finds the translatable detail of an entry: the `metadata.detail` of new entries, or the
 * key of a known legacy English sentence. Returns null when there is nothing to translate
 * (the caller then shows the raw `details` text).
 */
export function getActivityDetail(details: string | null, metadata: unknown): ActivityDetail | null {
  if (isRecord(metadata) && isRecord(metadata.detail) && typeof metadata.detail.key === 'string') {
    return metadata.detail as unknown as ActivityDetail;
  }
  const legacyKey = details ? LEGACY_DETAIL_KEYS[details] : undefined;
  if (legacyKey) return { key: legacyKey };

  // Older entries have no `detail`, but some saved plain data in `metadata`.
  if (isRecord(metadata)) {
    if (typeof metadata.operation === 'string' && typeof metadata.count === 'number') {
      return { key: `bulk_${metadata.operation}`, params: { count: metadata.count } };
    }
    if (metadata.source === 'navi') return { key: 'byNavi' };
  }
  return null;
}
