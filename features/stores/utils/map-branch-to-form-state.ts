/**
 * Map Branch to Form State Utility
 *
 * Converts a BranchForEdit database record into a CreateBranchFormState
 * object suitable for pre-filling the edit branch multi-step form.
 *
 * @param branch - The branch record fetched from the database
 * @returns A CreateBranchFormState with values pre-filled from the branch record
 *
 * @example
 * const formState = mapBranchToFormState(branch);
 * // formState.basicInfo.name === branch.name
 * // formState.contact.phone === branch.phone
 */
import { CREATE_BRANCH_INITIAL_VALUES } from '@/features/stores/constants/create-branch-form';
import type { OpeningHours } from '@/features/stores/types/branch';
import type { CreateBranchFormState } from '@/features/stores/types/create-branch-form.types';
import type { BranchForEdit } from '@/features/stores/types/edit-branch-form.types';
import { buildInitialState } from '@/features/stores/utils/branch-payment-methods.utils';

export function mapBranchToFormState(branch: BranchForEdit): CreateBranchFormState {
    let openingHours: OpeningHours = CREATE_BRANCH_INITIAL_VALUES.openingHours;

    if (branch.openingHours !== null && branch.openingHours !== undefined) {
        try {
            const parsed =
                typeof branch.openingHours === 'string'
                    ? JSON.parse(branch.openingHours)
                    : branch.openingHours;

            if (parsed && typeof parsed === 'object') {
                // New shape: has isOpen24Hours field
                if ('isOpen24Hours' in parsed) {
                    openingHours = parsed as OpeningHours;
                }
                // Old shape (has 'monday' key): migrate to initial values
                // rather than attempting a complex conversion
            }
        } catch {
            openingHours = CREATE_BRANCH_INITIAL_VALUES.openingHours;
        }
    }

    return {
        basicInfo: {
            name: branch.name ?? '',
            isMain: branch.isMain ?? false,
        },
        contact: {
            phone: branch.phone ?? '',
            email: branch.email ?? '',
        },
        address: {
            address: branch.address ?? '',
        },
        fulfillment: {
            supportsDelivery: branch.supportsDelivery ?? true,
            supportsPickup: branch.supportsPickup ?? true,
            deliveryFlatRate: branch.deliveryFlatRate ?? null,
            deliveryFreeAbove: branch.deliveryFreeAbove ?? null,
        },
        openingHours,
        paymentMethods: buildInitialState(
            branch.paymentMethods.map((pm) => ({
                method: pm.method,
                customKey: pm.customKey,
                isEnabled: pm.isEnabled,
                label: pm.label ?? undefined,
                surchargeType: pm.surchargeType,
                surchargeValue: pm.surchargeValue,
                alias: pm.alias ?? undefined,
                cbu: pm.cbu ?? undefined,
                bank: pm.bank ?? undefined,
                accountHolder: pm.accountHolder ?? undefined,
                cuit: pm.cuit ?? undefined,
                aliasMp: pm.aliasMp ?? undefined,
                paymentLink: pm.paymentLink ?? undefined,
                internalNote: pm.internalNote ?? undefined,
                cardBrands: pm.cardBrands ?? undefined,
                qrImageUrl: pm.qrImageUrl ?? undefined,
                posShowCollectionCard: pm.posShowCollectionCard,
                posShowShareButtons: pm.posShowShareButtons,
                posShowQr: pm.posShowQr,
                posShowBrands: pm.posShowBrands,
                showInStorefront: pm.showInStorefront,
            }))
        ),
    };
}
