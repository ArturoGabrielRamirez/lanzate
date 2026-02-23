/**
 * Create Store Form Types
 * 
 * Type definitions for the multi-step store creation form.
 * These types define the form state structure and context interface
 * used by the CreateStoreProvider.
 */

/**
 * Basic Info Step Data
 */
export interface CreateStoreBasicInfo {
    name: string;
    description?: string;
    subdomain: string;
}

/**
 * Contact Step Data
 */
export interface CreateStoreContact {
    phone: string | null;
    email: string | null;
}

/**
 * Initial Settings Step Data (Placeholder)
 */
export interface CreateStoreSettings {
    // Future settings can go here
    isPublic: boolean;
}

/**
 * Complete Form State
 */
export interface CreateStoreFormState {
    basicInfo: CreateStoreBasicInfo;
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
