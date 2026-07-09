/**
 * Map Branch Form State to Update Input Utility
 *
 * Converts a CreateBranchFormState (nested multi-step form structure)
 * into a flat UpdateBranchDataInput suitable for the data layer update operation.
 *
 * @param values - The form state from the edit branch multi-step form
 * @returns A flat UpdateBranchDataInput with all editable fields
 *
 * @example
 * const updateInput = mapBranchFormStateToUpdateInput(formValues);
 * await updateBranchAction(branchId, storeId, updateInput);
 */
import type { CreateBranchFormState } from '@/features/stores/types/create-branch-form.types';
import type { UpdateBranchDataInput } from '@/features/stores/types/data';

export function mapBranchFormStateToUpdateInput(
    values: CreateBranchFormState
): UpdateBranchDataInput {
    return {
        name: values.basicInfo.name,
        isMain: values.basicInfo.isMain,
        phone: values.contact.phone || null,
        email: values.contact.email || null,
        address: values.address.address || null,
        openingHours: values.openingHours,
        supportsDelivery: values.fulfillment.supportsDelivery,
        supportsPickup: values.fulfillment.supportsPickup,
        deliveryFlatRate: values.fulfillment.deliveryFlatRate,
        deliveryFreeAbove: values.fulfillment.deliveryFreeAbove,
    };
}
