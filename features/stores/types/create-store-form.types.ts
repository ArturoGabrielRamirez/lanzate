/**
 * Create Store Form Types
 *
 * Type definitions for the multi-step store creation form.
 * These types define the form state structure and context interface
 * used by the CreateStoreProvider.
 */

import type { MediaItem } from "@/features/global/types/media.types";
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
 * Initial Settings Step Data (Placeholder)
 */
export interface CreateStoreSettings {
    // Future settings can go here
    isPublic: boolean;
}

/**
 * Media Step Data
 */
export interface CreateStoreMedia {
    logo: MediaItem[];
    banner: MediaItem[];
}

/**
 * Complete Form State
 */
export interface CreateStoreFormState {
    basicInfo: CreateStoreBasicInfo;
    media: CreateStoreMedia;
    contact: CreateStoreContact;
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
