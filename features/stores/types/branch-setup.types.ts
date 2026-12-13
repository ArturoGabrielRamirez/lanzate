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

/**
 * Which part of the setup checklist is drawn: the dismissible setup cards, only the payment methods
 * warnings (the Operations home puts them full width under the first product card), or both.
 */
export type BranchSetupChecklistPart = 'all' | 'setup' | 'payment';

export interface BranchSetupChecklistProps {
    storeId: string;
    part?: BranchSetupChecklistPart;
    /** Already loaded statuses (the Operations home loads them once for both parts); when absent the action is called */
    statuses?: BranchSetupStatus[];
}

export interface ChecklistItemConfig {
    icon: LucideIcon;
    label: string;
    description: string;
    step: number;
}
