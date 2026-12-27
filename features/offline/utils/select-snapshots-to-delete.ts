/**
 * Which saved records to delete when `ownerId` is the person using the device: everything that belongs to someone
 * else. What is the person's own stays. The queue of sales (`lanzate_pos`) is not part of this: it keeps its own
 * `userId` and waits for its owner.
 */
export function selectSnapshotsToDelete<T extends { ownerId: string }>(records: readonly T[], ownerId: string): T[] {
  return records.filter((record) => record.ownerId !== ownerId)
}
