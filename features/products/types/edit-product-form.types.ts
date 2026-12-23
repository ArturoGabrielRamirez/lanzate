/**
 * Edit Product Form Types
 *
 * Type definitions for the product edit form.
 * ProductForEdit extends ProductWithAllRelations to include
 * attributeValues on each variant (needed to reconstruct the form state).
 */

import type { CreateProductFormState } from '@/features/products/types';
import type { VariantStockSnapshot } from '@/features/products/types/product-form-stock.types';
import type { ProductWithAllRelations } from '@/features/products/types/product.types';

import type { ProductVariant } from '@prisma/client';

/**
 * Serialized variant with attributeValues included.
 * Used only for the edit form initialization flow.
 */
export type ProductVariantForEdit = Omit<ProductVariant, 'price' | 'promotionalPrice' | 'cost'> & {
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
  /** IDs of attribute values linked to this variant */
  attributeValues: { attributeValueId: string }[];
  /** Sum of stock across all branches (null = no inventory rows / unlimited) */
  totalStock: number | null;
  /** Stock of each branch: the edit form shows it and lets it be adjusted, it never saves it. */
  inventory: { branchId: string; quantity: number }[];
};

/**
 * Product with all relations plus attributeValues on each variant.
 * Returned by getProductForEditData — used to initialize the edit form.
 */
export type ProductForEdit = Omit<ProductWithAllRelations, 'variants'> & {
  variants: ProductVariantForEdit[];
  /** Sum of quantity across all active (quantity > 0) ProductBatch rows for this product — lets the wizard disable the "Control de vencimientos" switch and show an accurate stock-vs-batches warning. */
  activeBatchQuantitySum: number;
};

/**
 * Props for EditProductForm (entry point component)
 */
export interface EditProductFormProps {
  /** Product ID to edit */
  productId: string;
  /** Store ID (used as media entity ID in edit mode) */
  storeId: string;
  /** Store subdomain — used for inline batch creation after product save */
  subdomain?: string;
  /** Optional trigger element to open the dialog (not needed in controlled mode) */
  trigger?: React.ReactNode;
  /** Controlled mode: whether the dialog is open. Without it the dialog opens from `trigger`. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Runs when the dialog closes; call `event.preventDefault()` to place the focus yourself (controlled mode has no trigger to return it to). */
  onCloseAutoFocus?: (event: Event) => void;
  /** Optional step to open the form on (1-4). Defaults to step 1. */
  initialStep?: number;
  /**
   * Edit just one section: shows only that step (a value of PRODUCT_FORM_STEPS) with Cancel and
   * Save, and saves from there. The pencil of a single detail uses it, so the person is not taken
   * through the other steps to the last one to save.
   */
  section?: number;
  /** Opens the "Nueva variante" panel as soon as the variants step shows (the detail's "Agregar variante" button). */
  openAddVariant?: boolean;
  /** Whether the current user can manage stock and create batches (default false) */
  canManageStock?: boolean;
}

/**
 * Props for EditProductLoadingSkeleton
 */
export interface EditProductLoadingSkeletonProps {
  /** The section being edited (a value of PRODUCT_FORM_STEPS); absent when the whole form opens. */
  section?: number;
}

/**
 * Props for one label + control placeholder of the loading skeleton. The widths and heights are
 * whole Tailwind classes so they are generated.
 */
export interface FieldSkeletonProps {
  labelWidth: string;
  controlHeight?: string;
}

/**
 * Props for EditProductFormContent
 */
export interface EditProductFormContentProps {
  productId: string;
  storeId: string;
  /** Store subdomain — used for inline batch creation */
  subdomain?: string;
  /** Whether the current user can manage stock (controls batch section visibility) */
  canManageStock?: boolean;
  /** Sum of active ProductBatch quantities — forwarded to ProductFormContent/OptionsVariantsStep. */
  activeBatchQuantitySum?: number;
  /** Edit just one section: see EditProductFormProps.section. */
  sectionStep?: number;
  /** See EditProductFormProps.openAddVariant. */
  openAddVariant?: boolean;
  /** Lets the stock of the variants be adjusted from inside the form (see FormStockAdjust). */
  existingStock?: VariantStockSnapshot[];
}

/**
 * Internal dialog state for EditProductForm
 */
export interface EditFormState {
  isOpen: boolean;
  isLoading: boolean;
  initialValues?: Partial<CreateProductFormState>;
  /** Sum of active (quantity > 0) ProductBatch quantities for this product — threaded through to OptionsVariantsStep to disable the tracksExpiry switch and power the stock-vs-batches warning. */
  activeBatchQuantitySum?: number;
  /** The stock of each branch of every variant when the form was opened, so it can be adjusted from inside it. */
  existingStock?: VariantStockSnapshot[];
}

/**
 * Props for the inline batch section rendered inside the product edit form
 */
export interface InlineBatchSectionProps {
  productId: string;
  storeId: string;
  subdomain: string;
}
