/**
 * Create Store Form Types
 *
 * Type definitions for the multi-step store creation form.
 * These types define the form state structure and context interface
 * used by the CreateStoreProvider.
 */

import type { MediaItem } from "@/features/global/types/media.types";
import type { BranchFulfillmentInput } from "@/features/stores/schemas/branch.schema";
import type {
  CreateStoreContactInput,
  CreateStoreInput,
} from "@/features/stores/schemas/schemaFactory";

/**
 * Basic Info Step Data
 *
 * Alias for the Yup-inferred CreateStoreInput — identical shape.
 */
export type CreateStoreBasicInfo = CreateStoreInput;

/**
 * Contact Step Data
 *
 * Alias for the Yup-inferred CreateStoreContactInput.
 */
export type CreateStoreContact = CreateStoreContactInput;

/**
 * Initial Settings Step Data
 */
export interface CreateStoreSettings {
    isPublic: boolean;
    /** Percentage (0-100). `null` means "no tax charged" — same convention as MinimumsTaxesCard. */
    taxRate: number | null;
}

/**
 * Media Step Data
 */
export interface CreateStoreMedia {
    logo: MediaItem[];
    banner: MediaItem[];
}

/**
 * Fulfillment Step Data (for the initial main branch)
 *
 * Alias for the Yup-inferred BranchFulfillmentInput — identical shape.
 */
export type CreateStoreFulfillment = BranchFulfillmentInput;

/**
 * Complete Form State
 */
export interface CreateStoreFormState {
    basicInfo: CreateStoreBasicInfo;
    media: CreateStoreMedia;
    contact: CreateStoreContact;
    fulfillment: CreateStoreFulfillment;
    settings: CreateStoreSettings;
}

/**
 * Step validation state - Re-exported from factory
 */
export type CreateStoreStepValidation = Record<number, boolean>;

/**
 * Create Store Context Type - Re-exported from factory
 * The context type is now provided by the generic factory
 */
export type {
    MultiStepFormContext as CreateStoreContextType,
    MultiStepFormProviderProps as CreateStoreProviderProps,
} from "@/features/global/types/multi-step-form";
