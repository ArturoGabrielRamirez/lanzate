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
    // Collection data fields (optional, for TRANSFER and MERCADOPAGO)
    alias?: string | null;
    cbu?: string | null;
    bank?: string | null;
    accountHolder?: string | null;
    cuit?: string | null;
    aliasMp?: string | null;
    paymentLink?: string | null;
    internalNote?: string | null;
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
    // Collection data fields
    alias: string | null;
    cbu: string | null;
    bank: string | null;
    accountHolder: string | null;
    cuit: string | null;
    aliasMp: string | null;
    paymentLink: string | null;
    internalNote: string | null;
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
    showWarning?: boolean;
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

/**
 * Props for the PaymentCollectionDataFields component.
 * Renders collection data fields (alias, CBU, etc.) for TRANSFER and MERCADOPAGO methods.
 */
export interface PaymentCollectionDataFieldsProps {
    method: OrderPaymentMethod;
    config: BranchPaymentMethodConfig;
    onChange: (patch: Partial<BranchPaymentMethodConfig>) => void;
}

/**
 * Props for the AdvancedPaymentSection component.
 * Wraps surcharge config and internal note in a collapsible panel.
 */
export interface AdvancedSectionProps {
    config: BranchPaymentMethodConfig;
    onChange: (patch: Partial<BranchPaymentMethodConfig>) => void;
    isPercentage: boolean;
}

/**
 * Props for the MissingConfigBadge component.
 */
export interface MissingConfigBadgeProps {
    className?: string;
}

/**
 * Props for the AliasPill component.
 */
export interface AliasPillProps {
    alias: string;
    className?: string;
}

/**
 * Props for the PaymentMethodConfigDialog component.
 * Opens a Dialog (desktop) / bottom drawer (mobile) to configure a single payment method.
 * Draft state is isolated inside the dialog — Cancel discards, Save commits.
 */
export interface PaymentMethodConfigDialogProps {
    open: boolean;
    config: BranchPaymentMethodConfig;
    onSave: (updated: BranchPaymentMethodConfig) => void;
    onClose: () => void;
}

/**
 * Props for the PaymentMethodsStep component.
 * When inlineConfigMode is true, clicking configure renders the config fields inline
 * instead of opening a new Dialog — prevents dialog-in-dialog in the edit flow.
 */
export interface PaymentMethodsStepProps {
    inlineConfigMode?: boolean;
}
