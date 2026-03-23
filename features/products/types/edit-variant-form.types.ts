/**
 * Edit Variant Form Types
 *
 * Types for the single-variant edit dialog and its form state.
 */

export interface EditVariantFormState {
  sku: string;
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
  barcode: string;
}

export interface EditVariantDialogProps {
  variantId: string;
  storeId: string;
  productId: string;
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

/** Data fetched from DB and passed into the form */
export interface VariantForEdit {
  id: string;
  sku: string;
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
  barcode: string | null;
  /** Reconstructed display label, e.g. "Rojo / Grande". Empty string for simple variants. */
  attributeCombination: string;
}

/**
 * Internal dialog state for EditVariantDialog
 */
export interface EditVariantDialogState {
  isOpen: boolean;
  isLoading: boolean;
  variant?: VariantForEdit;
}

export interface EditVariantFormProps {
  variant: VariantForEdit;
  storeId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export interface UpdateVariantInput {
  sku: string;
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
  barcode: string | null;
}
