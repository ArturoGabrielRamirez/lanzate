/**
 * Create Product Form Types
 *
 * Type definitions for the multi-step product creation form.
 * These types define the form state structure and context interface
 * used by the CreateProductProvider.
 */

import type { MediaItem } from '@/features/global/types/media.types';
import { type productBasicInfoSchema, type simpleVariantSchema } from '@/features/products/schemas/product.schema';

import type { AttributeType } from '@prisma/client';
import type { InferType } from 'yup';


/**
 * Basic Info Step Data
 *
 * Inferred from productBasicInfoSchema to ensure perfect type alignment.
 */
export type CreateProductBasicInfo = InferType<typeof productBasicInfoSchema>;

/**
 * Media Step Data
 *
 * Contains product images with ordering and primary selection.
 * Uses the shared MediaItem type from the media manager system.
 */
export interface CreateProductMedia {
  images: MediaItem[];
  /**
   * Only when editing a saved product: the image URLs it had when the form opened. What the form
   * deletes from the storage is computed against them (see getStaleProductImageUrls).
   */
  originalImageUrls?: string[];
}

/**
 * Product Option (Attribute) for variant generation
 *
 * Represents a customizable product attribute like Size or Color.
 */
export interface CreateProductOption {
  id: string;
  name: string;
  type: AttributeType;
  values: CreateProductOptionValue[];
}

export interface CreateProductOptionValue {
  id: string;
  value: string;
}

/**
 * Product Variant for the form
 *
 * Represents a specific combination of attribute values with pricing.
 */
export interface CreateProductVariantForm {
  id: string;
  sku: string;
  price: number;
  /**
   * Always null when loading an existing variant for edit — real stock is
   * per-branch, not a single number on the variant record (see
   * map-product-to-form-state.ts). This is what makes it into
   * UpdateFullProductInput.initialStock on save (map-form-state-to-update-input.ts);
   * leaving it null there means "untouched", so per-branch inventory survives
   * the edit. For display-only reads, use `totalStock` instead — never repurpose
   * this field for that, it would silently collapse branch-distributed stock
   * into a single main-branch row on save.
   */
  stock: number | null;
  /**
   * Current stock summed across branches — display-only, populated from
   * ProductVariantForEdit.totalStock when editing. Never read by
   * map-form-state-to-update-input.ts; has no effect on save.
   */
  totalStock?: number | null;
  /** Explicit per-variant signal for "Stock ilimitado" — not inferred from `stock === null`, since that also means "untouched" when loading an existing variant for edit. */
  trackInventory: boolean;
  attributeValueIds: string[];
  attributeCombination: string;
  /** Null when the product has variants — set later on the variant detail page. */
  physical: CreateProductPhysicalConfig | null;
  /** Null when the product has variants — set later on the variant detail page. */
  digital: CreateProductDigitalConfig | null;
  /**
   * Per-variant initial lote, used when the product has variants and
   * tracksExpiry is on. `quantity` is unused here — the lote's quantity is
   * this variant's own `stock` field, not a separately entered number.
   */
  initialBatch: InitialBatchFormData | null;
}

/**
 * Simple product variant (no options/attributes)
 *
 * Inferred from simpleVariantSchema, with `price` widened to `number | null`:
 * the schema keeps `.nullable().required(...)` so Yup still rejects `null` at
 * validation time, but Yup's `InferType` narrows a `.required()` field back to
 * non-nullable — which doesn't match the draft form state, where price starts
 * out empty (`null`) until the user types a value.
 */
export type CreateProductSimpleVariant = Omit<InferType<typeof simpleVariantSchema>, "price"> & {
  price: number | null;
};

/**
 * Variants Step Data
 *
 * Contains options (attributes) and generated variant combinations.
 * Also holds simpleVariant data for products without variants.
 */
export interface CreateProductVariants {
  hasVariants: boolean;
  options: CreateProductOption[];
  variants: CreateProductVariantForm[];
  simpleVariant: CreateProductSimpleVariant;
  /**
   * Edit mode, simple product: the id of its only variant. It is kept apart from `simpleVariant`
   * because that object is rewritten from the fields of the form on every keystroke, and the id is
   * no field. It lets the save find the variant even when its sku was edited.
   */
  existingSimpleVariantId?: string;
}

/**
 * Digital Product Configuration
 *
 * Configuration for digital products (downloadable files).
 */
export interface CreateProductDigitalConfig {
  downloadUrl: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  expirationDate: Date | null;
  downloadLimit: number | null;
}

/**
 * Physical Product Configuration
 *
 * Configuration for physical products (shipping dimensions).
 */
export interface CreateProductPhysicalConfig {
  weight: number | null;
  weightUnit: 'kg' | 'lb' | 'g' | 'oz';
  width: number | null;
  widthUnit: 'cm' | 'in' | 'm';
  height: number | null;
  heightUnit: 'cm' | 'in' | 'm';
  depth: number | null;
  depthUnit: 'cm' | 'in' | 'm';
}

/**
 * Configurations Step Data
 *
 * Contains product type settings, inventory, and flags.
 */
export interface InitialBatchFormData {
  quantity: number | null;
  expiryDate: string | null;
  batchCode: string | null;
  branchId: string | null;
}

export interface CreateProductConfigurations {
  isDigital: boolean;
  trackInventory: boolean;
  isFeatured: boolean;
  isNew: boolean;
  allowPromotions: boolean;
  tracksExpiry: boolean;
  initialBatch: InitialBatchFormData | null;
  digital: CreateProductDigitalConfig | null;
  physical: CreateProductPhysicalConfig | null;
}

/**
 * Complete Form State
 *
 * Contains all data for the multi-step product creation form.
 * Organized by step: basicInfo, media, variants, configurations.
 */
export interface CreateProductFormState {
  basicInfo: CreateProductBasicInfo;
  media: CreateProductMedia;
  variants: CreateProductVariants;
  configurations: CreateProductConfigurations;
  /** Barcode scanned/entered in Step 1 lookup — picked up by Step 3 on mount. */
  lookupBarcode?: string | null;
}

/**
 * Step validation state - Re-exported from factory
 *
 * Tracks which steps have been validated successfully.
 */
export type CreateProductStepValidation = Record<number, boolean>;

/**
 * Create Product Context Type - Re-exported from factory
 *
 * The context type is now provided by the generic factory.
 * Previously ~50 lines of interface definition, now just a type alias.
 */
export type {
  MultiStepFormContext as CreateProductContextType,
  MultiStepFormProviderProps as CreateProductProviderProps,
} from "@/features/global/types/multi-step-form";

/**
 * Props for CreateProductForm component
 */
export interface CreateProductFormProps {
  /** Custom trigger button */
  trigger?: React.ReactNode;
  /** Store ID to create product in */
  storeId: string;
}

/**
 * Props for CreateProductFormDialog component
 */
export interface CreateProductFormDialogProps {
  /** Custom trigger button */
  trigger?: React.ReactNode;
  /** Store ID to create product in */
  storeId: string;
}

/**
 * Props for CreateProductFormContent component
 */
export interface CreateProductFormContentProps {
  /** Store ID to create product in */
  storeId: string;
  /** Callback to go back to the method selection menu (used on step 1) */
  onGoBack: () => void;
  /** Callback to close the popup entirely */
  onCancel: () => void;
  /** Called once the product was created, before the dialog closes: its images are kept. */
  onCreated?: () => void;
}

/**
 * Available creation methods for a product
 */
export type CreateProductMethod = "barcode" | "scan" | "ai" | "manual";

/**
 * Phases of the product creation dialog flow
 */
export type CreateProductDialogPhase = "method" | "scan" | "ai" | "form";

/**
 * Props for CreateProductMethodSelectionContent component
 */
export interface CreateProductMethodSelectionContentProps {
  onContinue: (method: CreateProductMethod) => void;
  onCancel: () => void;
}
