/**
 * Branch Payment Methods Types
 *
 * Type definitions for branch-level payment method configuration.
 * Used by data layer, server actions, and form components.
 */

import type { OrderPaymentMethod, SurchargeType } from '@prisma/client';
import type { ReactNode } from 'react';

/**
 * A single payment method config as used in forms and action inputs.
 * Mirrors the BranchPaymentMethod model fields minus the DB-managed ones.
 */
export interface BranchPaymentMethodConfig {
    method: OrderPaymentMethod;
    customKey?: string | null; // null = standard method; cuid = custom OTHER entry
    isEnabled: boolean;
    label?: string;
    surchargeType: SurchargeType;
    surchargeValue: number;
}

/**
 * A single payment method row as returned from the database.
 * Decimal surchargeValue is serialized to number before returning.
 */
export interface BranchPaymentMethodRow {
    id: string;
    method: OrderPaymentMethod;
    customKey: string | null;
    label: string | null;
    isEnabled: boolean;
    surchargeType: SurchargeType;
    surchargeValue: number;
}

/**
 * Input type for the update-branch-payment-methods action.
 */
export interface UpdateBranchPaymentMethodsInput {
    branchId: string;
    storeId: string;
    methods: BranchPaymentMethodConfig[];
}

/**
 * Form state type for payment methods in CreateBranchFormState.
 * Array of method configs representing the current configuration.
 */
export type CreateBranchPaymentMethods = BranchPaymentMethodConfig[];

export interface BranchPaymentMethodsSectionProps {
    branchId: string;
    storeId: string;
}

export interface BranchWithPaymentMethods {
    id: string;
    name: string;
    isMain: boolean;
    paymentMethods: BranchPaymentMethodRow[];
}

export interface PaymentMethodBadgeProps {
    method: BranchPaymentMethodRow;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tMethods: any;
}

export interface BridgeContentProps {
    branchId: string;
    storeId: string;
    onClose: () => void;
}

export interface EditBranchPaymentMethodsDialogProps {
    branchId: string;
    storeId: string;
    trigger: ReactNode;
}

export interface DialogState {
    isOpen: boolean;
    isLoading: boolean;
    initialMethods: BranchPaymentMethodRow[] | null;
}
