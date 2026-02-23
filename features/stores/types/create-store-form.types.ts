/**
 * Create Store Form Types
 * 
 * Type definitions for the multi-step store creation form.
 * These types define the form state structure and context interface
 * used by the CreateStoreProvider.
 */

import type { CreateStoreMultiStepInput } from '@/features/stores/schemas/schemaFactory';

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
 * Step validation state
 */
export type CreateStoreStepValidation = Record<number, boolean>;

/**
 * Create Store Context Type
 */
export interface CreateStoreContextType {
    /** Current form values */
    values: CreateStoreFormState;
    /** Update form values (partial update) */
    setValues: (partial: Partial<CreateStoreFormState>) => void;
    /** Update basic info step values */
    setBasicInfo: (data: Partial<CreateStoreBasicInfo>) => void;
    /** Update contact step values */
    setContact: (data: Partial<CreateStoreContact>) => void;
    /** Update settings step values */
    setSettings: (data: Partial<CreateStoreSettings>) => void;
    /** Step validation state */
    isStepValid: CreateStoreStepValidation;
    /** Set validation state for a specific step */
    setStepValid: (step: number, valid: boolean) => void;
    /** Current step number (1-indexed) */
    step: number;
    /** Set current step */
    setStep: (step: number) => void;
    /** Go to next step */
    goToNextStep: () => void;
    /** Go to prev step */
    goToPrevStep: () => void;
    /** Whether can navigate to next step */
    canGoToNextStep: boolean;
    /** Whether can navigate to prev step */
    canGoToPrevStep: boolean;
    /** Whether dialog is open */
    isOpen: boolean;
    /** Open the dialog */
    openDialog: () => void;
    /** Close the dialog */
    closeDialog: () => void;
    /** Reset form to initial values */
    resetForm: () => void;
    /** Whether form is currently submitting */
    isSubmitting: boolean;
    /** Set submitting state */
    setIsSubmitting: (isSubmitting: boolean) => void;
}

/**
 * Props for CreateStoreProvider component
 */
export interface CreateStoreProviderProps {
    children: React.ReactNode;
    initialValues?: Partial<CreateStoreFormState>;
}
