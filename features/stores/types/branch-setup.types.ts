/**
 * Branch Setup Types
 *
 * Type definitions for the per-branch setup status check,
 * used to power the setup checklist on the store dashboard.
 */

import type { LucideIcon } from 'lucide-react';

/**
 * Status flags indicating whether a given active branch has completed
 * each required setup section.
 */
export interface BranchSetupStatus {
    branchId: string;
    branchName: string;
    isMain: boolean;
    storeId: string;
    hasAddress: boolean;
    hasOpeningHours: boolean;
    hasContact: boolean;
    hasImages: boolean;
    hasPaymentMethods: boolean;
    logoUrl: string | null;
    coverImage: string | null;
}

export interface BranchSetupChecklistProps {
    storeId: string;
}

export interface ChecklistItemConfig {
    icon: LucideIcon;
    label: string;
    description: string;
    step: number;
}
