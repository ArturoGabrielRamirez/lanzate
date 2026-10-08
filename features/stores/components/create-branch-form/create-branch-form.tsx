"use client";

import { CreateBranchFormDialog } from "@/features/stores/components/create-branch-form/create-branch-form-dialog";
import { CreateBranchProvider } from "@/features/stores/components/create-branch-form/create-branch-provider";
import type { CreateBranchFormProps } from "@/features/stores/types/create-branch-form.types";

/**
 * CreateBranchForm - Complete branch creation form with dialog
 *
 * Wraps the multi-step form in a dialog with the CreateBranchProvider.
 * Can be triggered by a custom button or uses a default one.
 *
 * @example
 * <CreateBranchForm storeId={store.id} />
 *
 * @example
 * <CreateBranchForm storeId={store.id} trigger={<Button>Crear Sucursal</Button>} />
 */
export function CreateBranchForm({ trigger, storeId }: CreateBranchFormProps) {
    return (
        <CreateBranchProvider>
            <CreateBranchFormDialog trigger={trigger} storeId={storeId} />
        </CreateBranchProvider>
    );
}
