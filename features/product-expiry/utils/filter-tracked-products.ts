import type {
  ExpiryStatus,
  TrackedBatchSubRow,
  TrackedProductFilters,
  TrackedProductRow,
} from '@/features/product-expiry/types';
import { worstOf } from '@/features/product-expiry/utils/derive-expiry-status';

/** Distinct branches of the loaded lots, by name, for the branch filter of the batches page. */
export function getTrackedProductBranches(products: TrackedProductRow[]): { id: string; name: string }[] {
  const branches = new Map<string, string>();
  for (const product of products) {
    for (const batch of product.batches) branches.set(batch.branchId, batch.branchName);
  }
  return [...branches.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function nearestExpiry(product: TrackedProductRow): number {
  // Lots come from the server ordered by expiry date; a product without lots goes last
  const first = product.batches[0];
  return first ? new Date(first.expiryDate).getTime() : Number.POSITIVE_INFINITY;
}

/**
 * Filters and sorts the tracked products of the batches page on the client.
 *
 * - `search`: product name contains the text (case-insensitive).
 * - `status` / `branchId`: a product stays when at least one of its lots matches, and it shows
 *   only those lots (lot count and worst status recomputed from them); with a branch, its stock
 *   gaps are narrowed to that branch too. A product without lots drops out with either filter.
 * - `sort`: by name (the server's order, the default), name descending, or nearest expiry first.
 */
export function filterTrackedProducts(
  products: TrackedProductRow[],
  { search = '', status = '', branchId = '', sort = 'name-asc' }: TrackedProductFilters,
): TrackedProductRow[] {
  const query = search.trim().toLowerCase();
  const narrowsLots = status !== '' || branchId !== '';

  const filtered = products.flatMap((product) => {
    if (query && !product.name.toLowerCase().includes(query)) return [];
    if (!narrowsLots) return [product];

    const batches = product.batches.filter(
      (batch: TrackedBatchSubRow) =>
        (status === '' || batch.expiryStatus === status) && (branchId === '' || batch.branchId === branchId),
    );
    if (batches.length === 0) return [];

    return [
      {
        ...product,
        batches,
        activeBatchCount: batches.length,
        worstStatus: batches.reduce<ExpiryStatus>((acc, batch) => worstOf(acc, batch.expiryStatus), 'OK'),
        stockGaps: branchId ? product.stockGaps.filter((gap) => gap.branchId === branchId) : product.stockGaps,
      },
    ];
  });

  if (sort === 'name-desc') return [...filtered].sort((a, b) => b.name.localeCompare(a.name));
  if (sort === 'expiry-asc') return [...filtered].sort((a, b) => nearestExpiry(a) - nearestExpiry(b));
  return filtered;
}
