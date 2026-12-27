/**
 * Edit Branch Form Types
 *
 * Type definitions for the edit branch multi-step form.
 * Follows the same pattern as edit-product-form.types.ts.
 */

import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';
import type { CreateBranchFormState } from '@/features/stores/types/create-branch-form.types';

import type { ReactNode } from 'react';


/**
 * Props for the BranchEditTrigger component.
 */
export type BranchEditTriggerProps = {
    branchId: string;
    storeId: string;
};

/**
 * Metadata passed through BranchFormMetaContext to branch form steps.
 * Used to adapt shared step UI for edit mode without coupling to the edit provider.
 */
export type BranchFormMeta = {
    /** True only in the edit form — the isMain field becomes a read-only
     * indicator there; changing which branch is main happens via the
     * dedicated "set as main" action. The create form never shows isMain
     * at all — a newly created branch is never main. */
    isEditMode: boolean;
};

/**
 * Branch data returned for the edit form, including store branch count.
 * Defined here (in types/) so client components can import it without
 * pulling in the data layer (and transitively Prisma/pg).
 */
export interface BranchForEdit {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    address: string | null;
    openingHours: unknown;
    isMain: boolean;
    storeId: string;
    branchCount: number;
    supportsDelivery: boolean;
    supportsPickup: boolean;
    deliveryFlatRate: number | null;
    deliveryFreeAbove: number | null;
    paymentMethods: BranchPaymentMethodRow[];
}

/**
 * Props for the EditBranchForm entry-point component.
 */
export interface EditBranchFormProps {
    branchId: string;
    storeId: string;
    /** Optional when the dialog is controlled with `open`. */
    trigger?: ReactNode;
    /** Controlled mode: whether the dialog is open. Without it the dialog opens from `trigger`. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** Runs when the dialog closes; call `event.preventDefault()` to place the focus yourself (controlled mode has no trigger to return it to). */
    onCloseAutoFocus?: (event: Event) => void;
    /** Optional step to open the form on (1-5). Defaults to step 1. */
    initialStep?: number;
}

/**
 * Props for the EditBranchFormContent component.
 */
export interface EditBranchFormContentProps {
    branchId: string;
    storeId: string;
}

/**
 * Internal state for the EditBranchForm component.
 * Tracks dialog open state, loading state, and pre-filled initial values.
 */
export interface EditFormState {
    isOpen: boolean;
    isLoading: boolean;
    initialValues?: CreateBranchFormState;
}
