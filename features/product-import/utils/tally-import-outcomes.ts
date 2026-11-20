import type { ImportRunSummary } from '@/features/product-import/types/product-import-ui.types';
import type {
  ImportDraftProduct,
  ImportProductOutcome,
} from '@/features/product-import/types/product-import.types';

export function emptyImportSummary(): ImportRunSummary {
  return { created: 0, skipped: 0, failed: 0, createdIds: [], failures: [], stopped: false };
}

/**
 * Adds the outcomes of one chunk to the running summary. `chunk` is the list of products that was sent:
 * an outcome's `index` is its position there. Outcomes with an unknown index are ignored.
 */
export function addChunkOutcomes(
  summary: ImportRunSummary,
  chunk: readonly ImportDraftProduct[],
  outcomes: readonly ImportProductOutcome[]
): ImportRunSummary {
  const next: ImportRunSummary = { ...summary, createdIds: [...summary.createdIds], failures: [...summary.failures] };

  for (const outcome of outcomes) {
    const draft = chunk[outcome.index];
    if (!draft) continue;

    if (outcome.status === 'created') {
      next.created += 1;
      next.createdIds.push(outcome.productId);
      continue;
    }
    if (outcome.status === 'skipped') next.skipped += 1;
    else next.failed += 1;
    next.failures.push({ productName: draft.name, line: draft.variants[0]?.rowNumber ?? 0, code: outcome.code });
  }

  return next;
}
