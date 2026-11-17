/**
 * On-demand loaders for the create/edit product dialogs.
 *
 * The dialogs' contents (method selection, the 4-step form, scan/AI/import flows) are heavy and were
 * shipped with the store header on every `/stores/[subdomain]` page, even when nobody opened them.
 * They are now loaded with `next/dynamic` from these same functions; calling them earlier (when the
 * pointer or focus reaches a trigger) warms the module cache so the dialog opens without a wait.
 * Each call after the first resolves from the cache.
 */

export const loadMethodSelectionContent = () =>
  import("@/features/products/components/create-form/create-product-method-selection-content");

export const loadCreateProductFormContent = () =>
  import("@/features/products/components/create-form/create-product-form-content");

export const loadScanProductContent = () =>
  import("@/features/products/components/create-form/scan-product-content");

export const loadAiCreateProductContent = () =>
  import("@/features/products/components/create-form/ai-create-product-content");

export const loadProductImportContent = () =>
  import("@/features/product-import/components/product-import-content");

export const loadBarcodeScannerDialog = () =>
  import("@/features/global/components/media/camera/barcode-scanner-dialog");

export const loadBarcodeManualEntryDialog = () =>
  import("@/features/global/components/media/camera/barcode-manual-entry-dialog");

export const loadEditProductFormContent = () =>
  import("@/features/products/components/edit-form/edit-product-form-content");

/** The two screens almost every create flow goes through: method selection, then the form. */
export function preloadCreateProductDialog(): void {
  void loadMethodSelectionContent();
  void loadCreateProductFormContent();
}

export function preloadEditProductDialog(): void {
  void loadEditProductFormContent();
}
