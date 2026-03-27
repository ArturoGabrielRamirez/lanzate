/**
 * Edit Branch Form Types
 *
 * Type definitions for the edit branch multi-step form.
 * Follows the same pattern as edit-product-form.types.ts.
 */

import type { ReactNode } from 'react';

import type { Branch } from '@prisma/client';

import type { CreateBranchFormState } from '@/features/stores/types/create-branch-form.types';

/**
 * Subset of Branch fields that are editable via the edit branch form.
 */
export type BranchForEdit = Pick<
    Branch,
    'id' | 'name' | 'phone' | 'email' | 'address' | 'openingHours' | 'isMain' | 'storeId'
>;

/**
 * Props for the EditBranchForm entry-point component.
 */
export interface EditBranchFormProps {
    branchId: string;
    storeId: string;
    trigger: ReactNode;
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
