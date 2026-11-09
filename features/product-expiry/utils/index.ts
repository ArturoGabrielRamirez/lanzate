export { deriveExpiryStatus, worstOf } from '@/features/product-expiry/utils/derive-expiry-status';
export { deductBatchInventoryFifo, restockBatchInventory } from '@/features/product-expiry/utils/deduct-batch-inventory-fifo';
export { compareBatchesForConsumption, computeSellableStock, isBatchExpired, planBatchDeduction, planBatchRestock } from '@/features/product-expiry/utils/plan-batch-movements';
export { getVariantDisplayLabel } from '@/features/product-expiry/utils/get-variant-display-label';
