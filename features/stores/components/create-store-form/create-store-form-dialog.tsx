"use client";

import {
    Dialog,
    DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { CreateStoreFormContent } from "@/features/stores/components/create-store-form/create-store-form-content";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";

/**
 * Props for CreateStoreFormDialog
 */
export interface CreateStoreFormDialogProps {
    /** Custom trigger button */
    trigger?: React.ReactNode;
}

/**
 * CreateStoreFormDialog - Dialog wrapper for the store creation form
 */
export function CreateStoreFormDialog({
    trigger,
}: CreateStoreFormDialogProps) {
    const { isOpen, openDialog, closeDialog } = useCreateStoreContext();

    return (
        <Dialog open={isOpen} onOpenChange={(open) => (open ? openDialog() : closeDialog())} responsive="drawer-mobile">
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <CreateStoreFormContent />
        </Dialog>
    );
}
