/**
 * Create Branch Form Types
 * 
 * Type definitions for the multi-step branch creation form.
 * These types define the form state structure and context interface
 * used by the CreateBranchProvider.
 */

import type { BranchAddressInput, BranchBasicInfoInput, BranchContactInput } from '@/features/stores/schemas/branch.schema';
import type { OpeningHours } from '@/features/stores/types/branch';

/**
 * Basic Info Step Data
 */
export type CreateBranchBasicInfo = BranchBasicInfoInput;

/**
 * Contact Step Data
 */
export type CreateBranchContact = BranchContactInput;

/**
 * Address Step Data
 */
export type CreateBranchAddress = BranchAddressInput;

/**
 * Inventory Step Data (Optional/Placeholder for initial stock)
 */
export interface CreateBranchInventory {
    // We can add space for initial inventory assignments here if needed
    initialStock: Array<{
        variantId: string;
        quantity: number;
    }>;
}

/**
 * Complete Form State
 */
export interface CreateBranchFormState {
    basicInfo: CreateBranchBasicInfo;
    contact: CreateBranchContact;
    address: CreateBranchAddress;
    inventory: CreateBranchInventory;
    openingHours: OpeningHours;
}

/**
 * Step validation state
 */
export type CreateBranchStepValidation = Record<number, boolean>;

/**
 * Create Branch Context Type
 */
export interface CreateBranchContextType {
    /** Current form values */
    values: CreateBranchFormState;
    /** Update form values (partial update) */
    setValues: (partial: Partial<CreateBranchFormState>) => void;
    /** Update basic info step values */
    setBasicInfo: (data: Partial<CreateBranchBasicInfo>) => void;
    /** Update contact step values */
    setContact: (data: Partial<CreateBranchContact>) => void;
    /** Update address step values */
    setAddress: (data: Partial<CreateBranchAddress>) => void;
    /** Update inventory step values */
    setInventory: (data: Partial<CreateBranchInventory>) => void;
    /** Update opening hours */
    setOpeningHours: (data: OpeningHours) => void;
    /** Step validation state */
    isStepValid: CreateBranchStepValidation;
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
 * Props for CreateBranchProvider component
 */
export interface CreateBranchProviderProps {
    children: React.ReactNode;
    initialValues?: Partial<CreateBranchFormState>;
}

/**
 * Props for CreateBranchForm component
 */
export interface CreateBranchFormProps {
    /** Custom trigger button */
    trigger?: React.ReactNode;
    /** Store ID to create branch in */
    storeId: string;
}

/**
 * Props for CreateBranchFormDialog component
 */
export interface CreateBranchFormDialogProps {
    /** Custom trigger button */
    trigger?: React.ReactNode;
    /** Store ID to create branch in */
    storeId: string;
}

/**
 * Props for CreateBranchFormContent component
 */
export interface CreateBranchFormContentProps {
    /** Store ID to create branch in */
    storeId: string;
}
