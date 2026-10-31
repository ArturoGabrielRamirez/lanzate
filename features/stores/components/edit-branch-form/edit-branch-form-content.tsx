"use client";

import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import { Stepper, Step } from "@/features/global/components/stepper";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { updateBranchPaymentMethodsAction } from "@/features/stores/actions/update-branch-payment-methods.action";
import { updateBranchAction } from "@/features/stores/actions/update-branch.action";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { CustomStepIndicator } from "@/features/stores/components/create-branch-form/custom-step-indicator";
import {
    BasicInfoStep,
    ContactStep,
    AddressStep,
    InventoryStep,
    OpeningHoursStep,
    PaymentMethodsStep,
} from "@/features/stores/components/create-branch-form/steps";
import { EditBranchDialogHeader } from "@/features/stores/components/edit-branch-form/edit-branch-dialog-header";
import { BRANCH_ERROR_MESSAGES, BRANCH_SUCCESS_MESSAGES } from "@/features/stores/constants";
import { PAYMENT_METHOD_VALIDATION_KEYS } from "@/features/stores/constants/branch-payment-methods.constants";
import type { EditBranchFormContentProps } from "@/features/stores/types/edit-branch-form.types";
import { getMissingCollectionData } from "@/features/stores/utils/branch-payment-methods.utils";
import { mapBranchFormStateToUpdateInput } from "@/features/stores/utils/map-branch-form-state-to-update-input";

/**
 * EditBranchFormContent - Form content for the edit branch dialog.
 *
 * Owns the submit logic (updateBranchAction). Consumes CreateBranchContext
 * (populated by EditToCreateBridge). Reuses all existing create-branch
 * step components unchanged.
 */
export function EditBranchFormContent({ branchId, storeId }: EditBranchFormContentProps) {
    const t = useTranslations();
    const {
        step,
        setStep,
        isStepValid,
        closeDialog,
        reset,
        setIsSubmitting,
        isSubmitting,
        values,
    } = useCreateBranchContext();

    /**
     * Validate required steps before submission.
     * Step 1 (Basic Info) must be valid before proceeding.
     */
    const validateAllSteps = useCallback((): boolean => {
        if (isStepValid[1] === false) {
            toast.error(t("store.branch.edit.validation.incompleteBasicInfo"));
            setStep(1);
            return false;
        }
        // Payment methods (step 6): no enabled method that can't be charged (M21).
        // isStepValid[6] knows the store's MP connection once the step was shown;
        // the transfer rule doesn't need it, so it's checked even if it wasn't.
        const missingPaymentData = values.paymentMethods
            .filter((m) => m.isEnabled)
            .map((m) => getMissingCollectionData(m))
            .find((missing) => missing !== null);
        if (missingPaymentData || isStepValid[6] === false) {
            toast.error(t(missingPaymentData ?? PAYMENT_METHOD_VALIDATION_KEYS.MERCADOPAGO_DATA_REQUIRED));
            setStep(6);
            return false;
        }
        return true;
    }, [isStepValid, setStep, t, values.paymentMethods]);

    /**
     * Handle form completion — maps form state to update input and calls updateBranchAction.
     * Also persists payment methods via updateBranchPaymentMethodsAction.
     */
    const handleComplete = useCallback(async () => {
        if (!validateAllSteps()) return;

        setIsSubmitting(true);

        startTransition(async () => {
            try {
                const updateInput = mapBranchFormStateToUpdateInput(values);
                const result = await updateBranchAction(branchId, storeId, updateInput);

                if (result.hasError) {
                    toast.error(
                        translateMessageKey(
                            result.message,
                            t,
                            t(BRANCH_ERROR_MESSAGES.UPDATE_FAILED),
                            result.messageValues
                        )
                    );
                    return;
                }

                // Persist payment methods separately
                if (values.paymentMethods.length > 0) {
                    const pmResult = await updateBranchPaymentMethodsAction({
                        branchId,
                        storeId,
                        methods: values.paymentMethods,
                    });
                    if (pmResult.hasError) {
                        toast.error(
                            translateMessageKey(
                                pmResult.message,
                                t,
                                t(BRANCH_ERROR_MESSAGES.UPDATE_FAILED),
                                pmResult.messageValues
                            )
                        );
                        return;
                    }
                }

                toast.success(t(BRANCH_SUCCESS_MESSAGES.UPDATED));
                closeDialog();
                reset();
            } catch {
                toast.error(t(BRANCH_ERROR_MESSAGES.UPDATE_FAILED));
            } finally {
                setIsSubmitting(false);
            }
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [values, branchId, storeId, setIsSubmitting, closeDialog, reset, validateAllSteps]);

    /**
     * Handle exit flow (back on first step).
     */
    const handleExitFlow = useCallback(() => {
        closeDialog();
    }, [closeDialog]);

    return (
        <>
            <EditBranchDialogHeader />

            <div className="flex-1 overflow-hidden px-2 md:px-3 xl:px-6 xl:pb-6 min-h-0">
                <Stepper
                    currentStep={step}
                    onStepChange={setStep}
                    onFinalStepCompleted={handleComplete}
                    onExitFlow={handleExitFlow}
                    onDestructiveCancel={handleExitFlow}
                    stepValidation={isStepValid}
                    isSubmitting={isSubmitting}
                    allowStepClick
                    renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
                    navigationConfig={{
                        backButtonText: t("store.branch.edit.actions.back"),
                        nextButtonText: t("store.branch.edit.actions.next"),
                        completeButtonText: isSubmitting
                            ? t("store.branch.edit.actions.updating")
                            : t("store.branch.edit.actions.submit"),
                        showBackOnFirstStep: true,
                        exitFlowTooltip: t("store.branch.edit.actions.cancel"),
                        destructiveCancelButtonText: t("store.branch.edit.actions.cancelFlow"),
                    }}
                    classNames={{
                        root: "h-full",
                        content: "flex-1 min-h-0",
                    }}
                >
                    <Step>
                        <BasicInfoStep />
                    </Step>
                    <Step>
                        <ContactStep />
                    </Step>
                    <Step>
                        <AddressStep />
                    </Step>
                    <Step>
                        <InventoryStep />
                    </Step>
                    <Step>
                        <OpeningHoursStep />
                    </Step>
                    <Step>
                        <PaymentMethodsStep storeId={storeId} />
                    </Step>
                </Stepper>
            </div>
        </>
    );
}
