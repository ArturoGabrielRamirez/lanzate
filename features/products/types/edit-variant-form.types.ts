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

  // Physical
  weight: number | null;
  weightUnit: 'kg' | 'lb' | 'g' | 'oz' | null;
  width: number | null;
  widthUnit: 'cm' | 'in' | 'm' | null;
  height: number | null;
  heightUnit: 'cm' | 'in' | 'm' | null;
  depth: number | null;
  depthUnit: 'cm' | 'in' | 'm' | null;

  // Digital
  downloadUrl: string | null;
  fileName: string | null;
  fileType: string | null;
  fileSize: number | null;
  expirationDate: Date | null;
  downloadLimit: number | null;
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
  /** From the parent product — decides whether to show physical or digital fields. */
  isDigital: boolean;

  // Physical
  weight: number | null;
  weightUnit: 'kg' | 'lb' | 'g' | 'oz' | null;
  width: number | null;
  widthUnit: 'cm' | 'in' | 'm' | null;
  height: number | null;
  heightUnit: 'cm' | 'in' | 'm' | null;
  depth: number | null;
  depthUnit: 'cm' | 'in' | 'm' | null;

  // Digital
  downloadUrl: string | null;
  fileName: string | null;
  fileType: string | null;
  fileSize: number | null;
  expirationDate: Date | null;
  downloadLimit: number | null;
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

  // Physical
  weight?: number | null;
  weightUnit?: string | null;
  width?: number | null;
  widthUnit?: string | null;
  height?: number | null;
  heightUnit?: string | null;
  depth?: number | null;
  depthUnit?: string | null;

  // Digital
  downloadUrl?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
  expirationDate?: Date | null;
  downloadLimit?: number | null;
}
