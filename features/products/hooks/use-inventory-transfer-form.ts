import { useEffect, useState, useTransition, useOptimistic } from "react";


import { getInventoryAction } from "@/features/products/actions/get-inventory.action";
import { LOW_STOCK_DEFAULT_THRESHOLD } from "@/features/products/constants";
import type { InventoryTransferInput } from "@/features/products/types";
import { getStoreBranchesAction } from "@/features/stores/actions/get-store-branches.action";
import type { SerializedBranch } from "@/features/stores/types/branch";

import type { UseFormReturn } from "react-hook-form";

interface UseInventoryTransferFormParams {
  storeId: string;
  /** Whether the dialog is currently open — branches are fetched only then */
  isOpen: boolean;
  /** Variant to check stock for; null when not resolved yet (e.g. multi-variant picker) */
  variantId: string | null;
  methods: UseFormReturn<InventoryTransferInput>;
}

interface UseInventoryTransferFormResult {
  branches: SerializedBranch[];
  isPendingBranches: boolean;
  sourceBranchId: string;
  destinationBranchId: string;
  quantity: number;
  sourceStock: number;
  optimisticStock: number;
  isPendingStock: boolean;
  isOutOfStock: boolean;
  isLowStock: boolean;
  isHealthyStock: boolean;
}

/**
 * useInventoryTransferForm
 *
 * Shared data plumbing for stock-transfer forms: loads the store's branches,
 * looks up the source stock whenever variant/source branch change, keeps
 * destination from colliding with source, and clears dependent fields when
 * the source turns out to have no stock. Extracted from what was previously
 * copy-pasted across TransferInventoryDialog and MultiVariantTransferDialog.
 */
export function useInventoryTransferForm({
  storeId,
  isOpen,
  variantId,
  methods,
}: UseInventoryTransferFormParams): UseInventoryTransferFormResult {
  const { watch, getValues, setValue } = methods;
  const sourceBranchId = watch("sourceBranchId");
  const destinationBranchId = watch("destinationBranchId");
  const quantity = watch("quantity");

  const [branches, setBranches] = useState<SerializedBranch[]>([]);
  const [sourceStock, setSourceStock] = useState(0);
  const [isPendingBranches, startBranchTransition] = useTransition();
  const [isPendingStock, startStockTransition] = useTransition();
  const [optimisticStock, setOptimisticStock] = useOptimistic(sourceStock);

  // Fetch branches whenever the dialog opens
  useEffect(() => {
    if (!isOpen) return;
    startBranchTransition(async () => {
      const result = await getStoreBranchesAction(storeId);
      if (!result.hasError && result.payload) setBranches(result.payload);
    });
  }, [storeId, isOpen]);

  // Fetch source stock whenever the resolved variant or source branch changes
  useEffect(() => {
    if (!sourceBranchId || !variantId) {
      startStockTransition(() => {
        setSourceStock(0);
        setOptimisticStock(0);
      });
      return;
    }
    startStockTransition(async () => {
      const result = await getInventoryAction(variantId, sourceBranchId);
      const stock = result.payload?.quantity ?? 0;
      setOptimisticStock(stock);
      setSourceStock(stock);
    });
  }, [sourceBranchId, variantId, startStockTransition, setOptimisticStock]);

  // Reset destination if it now matches the new source (prevents same-branch state)
  useEffect(() => {
    const currentDestination = getValues("destinationBranchId");
    if (currentDestination && currentDestination === sourceBranchId) {
      setValue("destinationBranchId", "", { shouldValidate: true });
    }
  }, [sourceBranchId, getValues, setValue]);

  const isOutOfStock = Boolean(sourceBranchId) && !isPendingStock && optimisticStock === 0;
  const isLowStock =
    Boolean(sourceBranchId) &&
    !isPendingStock &&
    optimisticStock > 0 &&
    optimisticStock <= LOW_STOCK_DEFAULT_THRESHOLD;
  const isHealthyStock =
    Boolean(sourceBranchId) && !isPendingStock && optimisticStock > LOW_STOCK_DEFAULT_THRESHOLD;

  // If the source turns out to have no stock, clear the fields that depend on it
  useEffect(() => {
    if (!isOutOfStock) return;
    setValue("destinationBranchId", "", { shouldValidate: true });
    setValue("quantity", 1, { shouldValidate: true });
  }, [isOutOfStock, setValue]);

  return {
    branches,
    isPendingBranches,
    sourceBranchId,
    destinationBranchId,
    quantity,
    sourceStock,
    optimisticStock,
    isPendingStock,
    isOutOfStock,
    isLowStock,
    isHealthyStock,
  };
}
