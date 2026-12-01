export { deriveExpiryStatus, worstOf } from '@/features/product-expiry/utils/derive-expiry-status';
export { deductBatchInventoryFifo, restockBatchInventory } from '@/features/product-expiry/utils/deduct-batch-inventory-fifo';
export { compareBatchesForConsumption, computeSellableStock, isBatchExpired, planBatchDeduction, planBatchRestock } from '@/features/product-expiry/utils/plan-batch-movements';
export { getVariantDisplayLabel } from '@/features/product-expiry/utils/get-variant-display-label';
export { validateInitialLots, computeDeclarableAmount, computeBlockingCause } from '@/features/product-expiry/utils/validate-initial-lots';
export { buildStockLotGapRows } from '@/features/product-expiry/utils/build-stock-lot-gap-rows';
export type { GapRowVariant } from '@/features/product-expiry/utils/build-stock-lot-gap-rows';
