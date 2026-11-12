'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { finishProductImportAction } from '@/features/product-import/actions/finish-product-import.action';
import { getProductImportContextAction } from '@/features/product-import/actions/get-product-import-context.action';
import { importProductsAction } from '@/features/product-import/actions/import-products.action';
import { IMPORT_CHUNK_DEFAULT_PRODUCTS } from '@/features/product-import/constants/product-import.constants';
import type {
  ImportDialogStage,
  ImportFileState,
  ImportProgress,
  ImportRunSummary,
} from '@/features/product-import/types/product-import-ui.types';
import type { ProductImportContext } from '@/features/product-import/types/product-import.types';
import { chunkArray } from '@/features/product-import/utils/chunk-array';
import { classifyImportFile } from '@/features/product-import/utils/classify-import-file';
import { decodeImportFile } from '@/features/product-import/utils/decode-import-file';
import { saveImportedDraftIds } from '@/features/product-import/utils/imported-drafts-storage';
import { parseProductImport } from '@/features/product-import/utils/parse-product-import';
import { addChunkOutcomes, emptyImportSummary } from '@/features/product-import/utils/tally-import-outcomes';
import type { InitialStockBranchOption } from '@/features/products/types/initial-stock-branch-field.types';
import { getBranchesAction } from '@/features/stores/actions/get-branches.action';

/**
 * State and steps of the product import screen: load what the store has (plan room, SKUs, branches), read and
 * check a file in the browser, then send its products to the server in chunks and add the results up.
 */
export function useProductImport(storeId: string) {
  const [stage, setStage] = useState<ImportDialogStage>('pick');
  const [fileState, setFileState] = useState<ImportFileState>({ status: 'empty' });
  const [isReading, setIsReading] = useState(false);
  const [context, setContext] = useState<ProductImportContext | null>(null);
  const [contextFailed, setContextFailed] = useState(false);
  const [branches, setBranches] = useState<InitialStockBranchOption[]>([]);
  const [chosenBranchId, setChosenBranchId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ImportProgress>({ processed: 0, total: 0 });
  const [summary, setSummary] = useState<ImportRunSummary>(emptyImportSummary());
  const [runFailed, setRunFailed] = useState(false);
  const stopRequested = useRef(false);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const [contextResult, branchesResult] = await Promise.all([
        getProductImportContextAction(storeId),
        getBranchesAction({ storeId, page: 1, pageSize: 100 }),
      ]);
      if (!mounted) return;

      if (contextResult.hasError || !contextResult.payload) {
        setContextFailed(true);
        return;
      }
      setContext(contextResult.payload);

      const list = branchesResult.hasError
        ? []
        : ((branchesResult.payload as { data?: InitialStockBranchOption[] } | null)?.data ?? []);
      setBranches(list);
    })();

    return () => {
      mounted = false;
    };
  }, [storeId]);

  // Without a choice the stock goes to the main branch, like the product form
  const stockBranchId = chosenBranchId ?? branches.find((branch) => branch.isMain)?.id ?? branches[0]?.id ?? null;

  const selectFile = useCallback(
    async (file: File) => {
      if (!context) return;

      const problem = classifyImportFile(file);
      if (problem) {
        setFileState({ status: 'problem', problem });
        return;
      }

      setIsReading(true);
      try {
        const text = decodeImportFile(await file.arrayBuffer());
        const result = parseProductImport(text, {
          existingSkus: context.existingSkus,
          existingSlugs: context.existingSlugs,
          existingNames: context.existingNames,
        });
        if (!result.ok) {
          setFileState({ status: 'rejected', reason: result });
          return;
        }
        setFileState({ status: 'ready', fileName: file.name, result });
        setStage('preview');
      } catch {
        setFileState({ status: 'problem', problem: 'UNREADABLE' });
      } finally {
        setIsReading(false);
      }
    },
    [context]
  );

  const backToPick = useCallback(() => {
    setFileState({ status: 'empty' });
    setStage('pick');
  }, []);

  const stop = useCallback(() => {
    stopRequested.current = true;
  }, []);

  const startImport = useCallback(async () => {
    if (fileState.status !== 'ready' || !stockBranchId) return;

    const { products } = fileState.result;
    const chunks = chunkArray(products, IMPORT_CHUNK_DEFAULT_PRODUCTS);
    stopRequested.current = false;
    setRunFailed(false);
    setProgress({ processed: 0, total: products.length });
    setStage('importing');

    let running = emptyImportSummary();
    let processed = 0;

    for (const chunk of chunks) {
      if (stopRequested.current) {
        running = { ...running, stopped: true };
        break;
      }

      const result = await importProductsAction({ storeId, stockBranchId, products: chunk });
      if (result.hasError || !result.payload) {
        // Something that would fail every chunk the same way (access, branch closed): stop instead of repeating it
        setRunFailed(true);
        running = { ...running, stopped: true };
        break;
      }

      running = addChunkOutcomes(running, chunk, result.payload.outcomes);
      processed += chunk.length;
      setProgress({ processed, total: products.length });
      setSummary(running);
    }

    setSummary(running);

    if (running.created + running.skipped + running.failed > 0) {
      await finishProductImportAction({
        storeId,
        created: running.created,
        skipped: running.skipped,
        failed: running.failed,
      });
    }
    if (running.createdIds.length > 0) saveImportedDraftIds(storeId, running.createdIds);

    setStage('done');
  }, [fileState, stockBranchId, storeId]);

  return {
    stage,
    fileState,
    isReading,
    context,
    contextFailed,
    branches,
    stockBranchId,
    setChosenBranchId,
    progress,
    summary,
    runFailed,
    selectFile,
    backToPick,
    startImport,
    stop,
  };
}
