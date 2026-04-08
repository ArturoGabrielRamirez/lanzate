/**
 * Branch Setup Types
 *
 * Type definitions for the main branch setup status check,
 * used to power the setup checklist on the store dashboard.
 */

import type { LucideIcon } from 'lucide-react';

/**
 * Status flags indicating whether the main branch has completed
 * each required setup section.
 */
export interface MainBranchSetupStatus {
    branchId: string;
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
