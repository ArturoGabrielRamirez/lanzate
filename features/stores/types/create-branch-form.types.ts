/**
 * Create Branch Form Types
 *
 * Type definitions for the multi-step branch creation form.
 * These types define the form state structure and context interface
 * used by the CreateBranchProvider.
 */

import type { BranchAddressInput, BranchBasicInfoInput, BranchContactInput, BranchFulfillmentInput } from '@/features/stores/schemas/branch.schema';
import type { OpeningHours } from '@/features/stores/types/branch';
import type { CreateBranchPaymentMethods } from '@/features/stores/types/branch-payment-methods.types';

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
 * Fulfillment Step Data (delivery & pickup configuration)
 */
export type CreateBranchFulfillment = BranchFulfillmentInput;

/**
 * Inventory Step Data (Optional/Placeholder for initial stock)
 */
export interface CreateBranchInventory {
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
    fulfillment: CreateBranchFulfillment;
    openingHours: OpeningHours;
    paymentMethods: CreateBranchPaymentMethods;
}

/**
 * Step validation state - Re-exported from factory
 */
export type CreateBranchStepValidation = Record<number, boolean>;

/**
 * Create Branch Context Type - Re-exported from factory
 *
 * The context type is now provided by the generic factory.
 * Previously ~50 lines of interface definition, now just a type alias.
 *
 * Special properties:
 * - openingHours: Part of CreateBranchFormState, handled automatically by factory
 * - All step-specific setters replaced with generic setValues() method
 */
export type {
    MultiStepFormContext as CreateBranchContextType,
    MultiStepFormProviderProps as CreateBranchProviderProps,
} from "@/features/global/types/multi-step-form";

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
