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
    // Advanced fields (payment-methods-advanced spec)
    cardBrands?: string[] | null;
    qrImageUrl?: string | null;
    posShowCollectionCard: boolean;
    posShowShareButtons: boolean;
    posShowQr: boolean;
    posShowBrands: boolean;
    // Offered in the online store checkout — missing means true (the DB default)
    showInStorefront?: boolean;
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
    // Advanced fields (payment-methods-advanced spec)
    cardBrands: string[] | null;
    qrImageUrl: string | null;
    posShowCollectionCard: boolean;
    posShowShareButtons: boolean;
    posShowQr: boolean;
    posShowBrands: boolean;
    showInStorefront: boolean;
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

/**
 * Props for the PaymentMethodsStep component.
 * storeId lets it read the store's Mercado Pago connection (M21).
 */
export interface PaymentMethodsStepProps {
    storeId?: string;
}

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
    // Store's Mercado Pago connection — undefined while unknown (M21)
    isMpConnected?: boolean;
    onSave: (updated: BranchPaymentMethodConfig) => void;
    onClose: () => void;
}

/**
 * Props for the CardBrandSelector component.
 * Renders a multi-select chip group for card brand selection.
 */
export interface CardBrandSelectorProps {
    selected: string[] | null | undefined;
    onChange: (brands: string[]) => void;
}

/**
 * Props for the PosVisibilitySection component.
 * Renders a collapsible panel of per-method POS visibility toggles.
 */
export interface PosVisibilitySectionProps {
    method: OrderPaymentMethod;
    config: BranchPaymentMethodConfig;
    onChange: (patch: Partial<BranchPaymentMethodConfig>) => void;
}
