import { getStoredEntityName } from '@/features/activity-log/utils/activity-detail';
import { entityLabelKey, getEntityLabelsData } from '@/features/global/data/get-entity-labels.data';

type EntryWithEntity = {
  entityType: string;
  entityId: string;
  metadata: unknown;
};

/**
 * Adds `entityName` to activity-log rows: the name saved when the entry was written, or,
 * for older entries, the entity's current name (one query per entity type for the whole page).
 * Entities that were deleted keep `null`. Public profile viewers never get names.
 */
export async function attachEntityNamesData<T extends EntryWithEntity>(
  items: T[],
  options: { isPublicView?: boolean } = {},
): Promise<(T & { entityName: string | null })[]> {
  if (options.isPublicView) {
    return items.map((item) => ({ ...item, entityName: null }));
  }

  const lookedUp = await getEntityLabelsData(
    items
      .filter((item) => !getStoredEntityName(item.metadata))
      .map((item) => ({ entityType: item.entityType, entityId: item.entityId })),
  );

  return items.map((item) => ({
    ...item,
    entityName:
      getStoredEntityName(item.metadata) ??
      lookedUp.get(entityLabelKey({ entityType: item.entityType, entityId: item.entityId })) ??
      null,
  }));
}
