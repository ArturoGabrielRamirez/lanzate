/**
 * Branch Setup Types
 *
 * Type definitions for the main branch setup status check,
 * used to power the setup checklist on the store dashboard.
 */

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
}
