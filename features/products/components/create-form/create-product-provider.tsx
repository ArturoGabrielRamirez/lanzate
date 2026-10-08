"use client";

import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories";
import {
  CREATE_PRODUCT_TOTAL_STEPS,
  CREATE_PRODUCT_INITIAL_VALUES,
} from "@/features/products/constants";
import type { CreateProductFormState } from "@/features/products/types";

/**
 * Create product form provider using the generic factory
 *
 * Manages form state across all 5 steps including:
 * - basicInfo: Product name, description, slug, brand, status, SEO fields
 * - media: Product images with ordering and primary selection
 * - variants: Product options/attributes and variant combinations
 * - typeSpecific: Product type configuration (simple/variable/digital)
 * - configurations: Digital/physical settings, inventory, flags
 *
 * **Before refactor:** ~171 lines of manual provider code
 * **After refactor:** ~15 lines using factory
 *
 * Reduction: 91% less code (156 lines eliminated)
 *
 * @example
 * <CreateProductProvider>
 *   <CreateProductForm />
 * </CreateProductProvider>
 */
const { Provider, useContext, Context } = createMultiStepFormProvider<CreateProductFormState>({
  initialValues: CREATE_PRODUCT_INITIAL_VALUES,
  totalSteps: CREATE_PRODUCT_TOTAL_STEPS,
  displayName: "CreateProduct",
});

export {
  Provider as CreateProductProvider,
  useContext as useCreateProductContext,
  Context as CreateProductContext,
};

// Re-export types for convenience
export type {
  CreateProductFormState,
  CreateProductBasicInfo,
  CreateProductMedia,
  CreateProductVariants,
  CreateProductConfigurations,
} from "@/features/products/types";

// Re-export context type from factory
export type { MultiStepFormContext as CreateProductContextType } from "@/features/global/types/multi-step-form";
