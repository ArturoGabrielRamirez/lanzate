"use client";

import {
    Dialog,
    DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { CreateBranchFormContent } from "@/features/stores/components/create-branch-form/create-branch-form-content";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import type { CreateBranchFormDialogProps } from "@/features/stores/types/create-branch-form.types";

/**
 * CreateBranchFormDialog - Dialog wrapper for the branch creation form
 */
export function CreateBranchFormDialog({
    trigger,
    storeId,
}: CreateBranchFormDialogProps) {
    const { isOpen, openDialog, closeDialog } = useCreateBranchContext();

    return (
        <Dialog open={isOpen} onOpenChange={(open) => (open ? openDialog() : closeDialog())} responsive="drawer-mobile">
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <CreateBranchFormContent storeId={storeId} />
        </Dialog>
    );
}
