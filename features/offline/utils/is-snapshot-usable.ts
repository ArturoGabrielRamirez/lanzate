/**
 * Whether a saved record may be read by `ownerId`: it exists, belongs to that person and has the shape this code
 * understands. A record of another owner or another `schema` is ignored (and replaced on the next preload).
 */
export function isSnapshotUsable(
  record: { ownerId: string; schema: number } | null | undefined,
  ownerId: string | null,
  schema: number
): boolean {
  if (!record || !ownerId) {
    return false
  }

  return record.ownerId === ownerId && record.schema === schema
}
