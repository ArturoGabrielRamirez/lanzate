"use client";

import { useTranslations } from "next-intl";
import { Fragment, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/features/global/components/dialog/dialog";
import { useOpenAtStep } from "@/features/global/hooks/use-open-at-step";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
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

/** Total number of steps in the edit branch form. */
const EDIT_BRANCH_TOTAL_STEPS = 6;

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
 *   initialStep={3}
 * />
 */
export function EditBranchForm({ branchId, storeId, trigger, initialStep, open, onOpenChange, onCloseAutoFocus }: EditBranchFormProps) {
    const t = useTranslations();
    const [internalState, setState] = useState<EditFormState>({
        isOpen: false,
        isLoading: false,
        initialValues: undefined,
    });
    // Controlled mode: `open` decides if the dialog shows; the fetch state stays internal
    const isControlled = open !== undefined;
    const state: EditFormState = isControlled
        ? { ...internalState, isOpen: open, isLoading: open && !internalState.initialValues }
        : internalState;

    // Controlled: when the parent closes the dialog, drop the loaded values so it reopens fresh
    useEffect(() => {
        if (isControlled && !open) {
            setState({ isOpen: false, isLoading: false, initialValues: undefined });
        }
    }, [isControlled, open]);

    // Synchronous — DialogTrigger handles the event, fetch runs in useEffect
    const handleOpen = useCallback(() => {
        if (isControlled) {
            onOpenChange?.(true);
            return;
        }
        if (state.isOpen || state.isLoading) return;
        setState({ isOpen: true, isLoading: true, initialValues: undefined });
    }, [state.isOpen, state.isLoading, isControlled, onOpenChange]);

    const handleClose = useCallback(() => {
        onOpenChange?.(false);
        setState({ isOpen: false, isLoading: false, initialValues: undefined });
    }, [onOpenChange]);

    // Fetch branch data once the dialog is open
    useEffect(() => {
        if (!state.isOpen || !state.isLoading) return;

        let cancelled = false;

        getBranchForEditAction(branchId, storeId)
            .then((result) => {
                if (cancelled) return;
                if (result.hasError || !result.payload) {
                    toast.error(t(BRANCH_ERROR_MESSAGES.NOT_FOUND));
                    onOpenChange?.(false);
                    setState({ isOpen: false, isLoading: false, initialValues: undefined });
                    return;
                }
                const branch = result.payload as BranchForEdit;
                setState({
                    isOpen: true,
                    isLoading: false,
                    initialValues: mapBranchToFormState(branch),
                });
            })
            .catch(() => {
                if (cancelled) return;
                toast.error(t(BRANCH_ERROR_MESSAGES.UPDATE_FAILED));
                onOpenChange?.(false);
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

            {/* Single DialogContent prevents unmount/remount flash during loading→loaded transition */}
            <DialogContent
                size="lg"
                scroll="own"
                className="p-0"
                onCloseAutoFocus={onCloseAutoFocus}
            >
                {state.isLoading ? (
                    <EditBranchLoadingContent />
                ) : state.initialValues ? (
                    <EditBranchProvider initialValues={state.initialValues}>
                        <EditFormSync onClose={handleClose} initialStep={initialStep} />
                        <EditToCreateBridge>
                            <EditBranchFormContent branchId={branchId} storeId={storeId} />
                        </EditToCreateBridge>
                    </EditBranchProvider>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}

/**
 * Opens the provider dialog on mount and syncs its close back to the outer state.
 * If `initialStep` is provided and valid (1-6), navigates directly to that step
 * after the dialog opens. See useOpenAtStep for the shared mechanism.
 */
function EditFormSync({ onClose, initialStep }: { onClose: () => void; initialStep?: number }) {
    const { isOpen, openDialog, setStep } = useEditBranchContext();

    useOpenAtStep({
        isOpen,
        openDialog,
        setStep,
        initialStep,
        totalSteps: EDIT_BRANCH_TOTAL_STEPS,
        onClose,
    });

    return null;
}

/**
 * Inner skeleton content shown while branch data is being fetched.
 * Rendered inside the shared DialogContent — no DialogContent wrapper here.
 * Matches the 5-step form structure (BasicInfoStep on step 1).
 */
function EditBranchLoadingContent() {
    const t = useTranslations();
    return (
        <>
            <DialogTitle className="sr-only">{t("store.branch.edit.dialog.title.1")}</DialogTitle>

            {/* Header — matches EditBranchDialogHeader (px-3 pt-6 pb-2), centered
                on mobile / left-aligned on desktop like DialogHeader's default.
                Skeleton divs are fixed-width blocks, so centering them needs
                items-center (text-align alone has no effect on block elements). */}
            <div className="flex flex-col items-center gap-1.5 px-3 pt-6 pb-2 sm:items-start">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-64" />
            </div>

            {/* Main content — matches EditBranchFormContent's wrapper div */}
            <div className="flex-1 overflow-hidden px-2 md:px-3 xl:px-6 xl:pb-6 min-h-0">
                <div className="flex flex-col gap-4 h-full">

                    {/* Step indicator row — 5 steps matching CustomStepIndicator/GenericStepIndicator */}
                    <div className="flex w-full items-center justify-center gap-1 md:gap-2 md:py-3 md:px-6">
                        {/* Step 1: active */}
                        <div className="flex flex-col items-center gap-1 px-0.5 md:px-2 min-w-0">
                            <Skeleton className="w-8 h-8 md:w-10 md:h-10 rounded-full" />
                            <Skeleton className="hidden sm:block h-2.5 w-12 rounded" />
                        </div>
                        {/* Steps 2–6: inactive, with connectors */}
                        {[2, 3, 4, 5, 6].map((n) => (
                            <Fragment key={n}>
                                <div className="h-0.5 flex-1 min-w-1.5 max-w-3 md:min-w-6 md:max-w-12 rounded bg-muted" />
                                <div className="flex flex-col items-center gap-1 px-0.5 md:px-2 min-w-0">
                                    <Skeleton className="w-3 h-3 md:w-10 md:h-10 rounded-full" />
                                    <Skeleton className="hidden sm:block h-2.5 w-12 rounded" />
                                </div>
                            </Fragment>
                        ))}
                    </div>

                    {/* Step content — matches BasicInfoStep layout */}
                    <div className="flex-1 min-h-0 overflow-y-auto">
                        <div className="space-y-6 px-1 pt-1">
                            <div className="space-y-2">
                                <Skeleton className="h-7 w-44" />
                                <Skeleton className="h-4 w-64 max-w-full" />
                            </div>
                            <div className="space-y-4">
                                {/* Name input */}
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-20" />
                                    <Skeleton className="h-9 w-full" />
                                </div>
                                {/* isMain switch row */}
                                <div className="flex items-start gap-3 pt-2">
                                    <Skeleton className="w-9 h-5 rounded-full shrink-0 mt-0.5" />
                                    <div className="space-y-1.5">
                                        <Skeleton className="h-4 w-36" />
                                        <Skeleton className="h-3 w-52 max-w-full" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Separator */}
                    <div className="h-px w-full bg-border" />

                    {/* Navigation — matches StepNavigation (justify-between) */}
                    <div className="flex items-center justify-between pb-2">
                        <Skeleton className="h-9 w-20 rounded-md" />
                        <Skeleton className="h-9 w-24 rounded-md" />
                    </div>

                </div>
            </div>
        </>
    );
}
