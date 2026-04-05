"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/features/global/components/dialog/dialog";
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
const EDIT_BRANCH_TOTAL_STEPS = 5;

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
export function EditBranchForm({ branchId, storeId, trigger, initialStep }: EditBranchFormProps) {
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

            {/* Single DialogContent prevents unmount/remount flash during loading→loaded transition */}
            <DialogContent
                size="lg"
                className="overflow-hidden flex flex-col p-0 max-h-[90vh] h-fit inset-0 max-sm:transform-none max-sm:top-0 max-sm:left-0 max-sm:translate-none sm:top-1/2 sm:left-1/2"
            >
                {state.isLoading ? (
                    <EditBranchLoadingContent />
                ) : state.initialValues ? (
                    <EditBranchProvider initialValues={state.initialValues}>
                        <EditFormSync onClose={handleClose} initialStep={initialStep} />
                        <EditToCreateBridge isMainLocked={state.isMainLocked}>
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
 * If `initialStep` is provided and valid (1-5), navigates directly to that step
 * after the dialog opens.
 *
 * Uses a ref to avoid triggering onClose on initial render (provider starts with isOpen=false).
 */
function EditFormSync({ onClose, initialStep }: { onClose: () => void; initialStep?: number }) {
    const { isOpen, openDialog, setStep } = useEditBranchContext();
    const hasOpenedRef = useRef(false);

    useEffect(() => {
        openDialog();

        if (
            initialStep !== undefined &&
            initialStep >= 1 &&
            initialStep <= EDIT_BRANCH_TOTAL_STEPS
        ) {
            setStep(initialStep);
        }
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
 * Inner skeleton content shown while branch data is being fetched.
 * Rendered inside the shared DialogContent — no DialogContent wrapper here.
 * Matches the 5-step form structure (BasicInfoStep on step 1).
 */
function EditBranchLoadingContent() {
    const t = useTranslations();
    return (
        <>
            <DialogTitle className="sr-only">{t("store.branch.edit.dialog.title.1")}</DialogTitle>

            {/* Header — matches EditBranchDialogHeader (px-3 pt-6 pb-2) */}
            <div className="px-3 pt-6 pb-2 space-y-1.5">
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
                        {/* Steps 2–5: inactive, with connectors */}
                        {[2, 3, 4, 5].map((n) => (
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
