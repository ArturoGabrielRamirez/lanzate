/**
 * Finds the variant a variant of the product form already is: by its id first, which stays the same
 * when the sku is edited, and by its sku as a fallback (a variant whose id never made it into the
 * form, or a caller that does not send ids).
 *
 * Without the id, editing the sku of a variant looked like a brand new variant: the old one was
 * archived with its history and the new one started with the whole stock in the main branch.
 */
export function findExistingVariant<TExisting>(
  incoming: { id?: string; sku: string },
  existingById: ReadonlyMap<string, TExisting>,
  existingBySku: ReadonlyMap<string, TExisting>,
): TExisting | undefined {
  return (incoming.id ? existingById.get(incoming.id) : undefined) ?? existingBySku.get(incoming.sku);
}
