"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/features/global/components/dialog/dialog";
import { getBranchForEditAction } from "@/features/stores/actions/get-branch-for-edit.action";
import { EditBranchFormContent } from "@/features/stores/components/edit-branch-form/edit-branch-form-content";
import {
    EditBranchProvider,
    EditToCreateBridge,
    useEditBranchContext,
} from "@/features/stores/components/edit-branch-form/edit-branch-provider";
import { BRANCH_ERROR_MESSAGES } from "@/features/stores/constants";
import type { EditBranchFormProps, EditFormState, BranchForEdit } from "@/features/stores/types/edit-branch-form.types";
import { mapBranchToFormState } from "@/features/stores/utils/map-branch-to-form-state";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/**
 * EditBranchForm
 *
 * Entry point for editing a branch. Opens the dialog immediately on click via
 * DialogTrigger (proper Radix/Vaul integration), shows a loading skeleton while
 * fetching, then populates the form once data is ready.
 *
 * @example
 * <EditBranchForm
 *   branchId="branch-123"
 *   storeId="store-456"
 *   trigger={<Button>Edit</Button>}
 * />
 */
export function EditBranchForm({ branchId, storeId, trigger }: EditBranchFormProps) {
    const t = useTranslations();
    const [state, setState] = useState<EditFormState>({
        isOpen: false,
        isLoading: false,
        initialValues: undefined,
    });

    // Synchronous — DialogTrigger handles the event, fetch runs in useEffect
    const handleOpen = useCallback(() => {
        if (state.isOpen || state.isLoading) return;
        setState({ isOpen: true, isLoading: true, initialValues: undefined });
    }, [state.isOpen, state.isLoading]);

    const handleClose = useCallback(() => {
        setState({ isOpen: false, isLoading: false, initialValues: undefined });
    }, []);

    // Fetch branch data once the dialog is open
    useEffect(() => {
        if (!state.isOpen || !state.isLoading) return;

        let cancelled = false;

        getBranchForEditAction(branchId, storeId)
            .then((result) => {
                if (cancelled) return;
                if (result.hasError || !result.payload) {
                    toast.error(t(BRANCH_ERROR_MESSAGES.NOT_FOUND));
                    setState({ isOpen: false, isLoading: false, initialValues: undefined });
                    return;
                }
                const branch = result.payload as BranchForEdit;
                setState({
                    isOpen: true,
                    isLoading: false,
                    initialValues: mapBranchToFormState(branch),
                    isMainLocked: branch.isMain && branch.branchCount === 1,
                });
            })
            .catch(() => {
                if (cancelled) return;
                toast.error(t(BRANCH_ERROR_MESSAGES.UPDATE_FAILED));
                setState({ isOpen: false, isLoading: false, initialValues: undefined });
            });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state.isOpen]);

    return (
        <Dialog
            open={state.isOpen}
            onOpenChange={(open) => { if (!open) handleClose(); }}
            responsive="drawer-mobile"
        >
            {trigger && (
                <DialogTrigger asChild onClick={handleOpen}>
                    {trigger}
                </DialogTrigger>
            )}

            {state.isLoading ? (
                <EditBranchLoadingContent />
            ) : state.initialValues ? (
                <EditBranchProvider initialValues={state.initialValues}>
                    <EditFormSync onClose={handleClose} />
                    <EditToCreateBridge isMainLocked={state.isMainLocked}>
                        <EditBranchFormContent branchId={branchId} storeId={storeId} />
                    </EditToCreateBridge>
                </EditBranchProvider>
            ) : null}
        </Dialog>
    );
}

/**
 * Opens the provider dialog on mount and syncs its close back to the outer state.
 * Uses a ref to avoid triggering onClose on initial render (provider starts with isOpen=false).
 */
function EditFormSync({ onClose }: { onClose: () => void }) {
    const { isOpen, openDialog } = useEditBranchContext();
    const hasOpenedRef = useRef(false);

    useEffect(() => {
        openDialog();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (isOpen) {
            hasOpenedRef.current = true;
        } else if (hasOpenedRef.current) {
            onClose();
        }
    }, [isOpen, onClose]);

    return null;
}

/**
 * Skeleton shown immediately while branch data is being fetched.
 * Mimics the 4-step structure of the edit branch form dialog.
 */
function EditBranchLoadingContent() {
    const t = useTranslations();
    return (
        <DialogContent size="lg" className="overflow-hidden">
            <DialogTitle className="sr-only">{t("store.branch.edit.dialog.title.1")}</DialogTitle>
            {/* Header */}
            <div className="px-3 pt-6 pb-2 space-y-2">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-64" />
            </div>

            {/* Step indicator */}
            <div className="flex items-center justify-center gap-2 py-2 px-3">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-2.5 w-2.5 rounded-full" />
                ))}
            </div>

            {/* Form fields */}
            <div className="flex-1 px-3 space-y-5 py-4">
                <div className="space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-10 w-full" />
                </div>
                <div className="space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-10 w-full" />
                </div>
                <div className="space-y-2">
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="h-10 w-full" />
                </div>
                <div className="space-y-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-10 w-full" />
                </div>
            </div>

            {/* Navigation */}
            <div className="flex items-center justify-between px-3 pb-6 pt-2">
                <Skeleton className="h-9 w-20" />
                <Skeleton className="h-9 w-24" />
            </div>
        </DialogContent>
    );
}
