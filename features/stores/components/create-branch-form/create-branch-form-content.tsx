"use client";

import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import { DialogContent } from "@/features/global/components/dialog/dialog";
import { Stepper, Step } from "@/features/global/components/stepper";
import { useMultiStepFormKeyboard } from "@/features/global/hooks/use-multi-step-form-keyboard";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { createBranchAction } from "@/features/stores/actions/create-branch.action";
import { updateBranchPaymentMethodsAction } from "@/features/stores/actions/update-branch-payment-methods.action";
import { CreateBranchDialogHeader } from "@/features/stores/components/create-branch-form/create-branch-dialog-header";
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
import { BRANCH_ERROR_MESSAGES, BRANCH_SUCCESS_MESSAGES } from "@/features/stores/constants";
import { PAYMENT_METHOD_VALIDATION_KEYS } from "@/features/stores/constants/branch-payment-methods.constants";
import type { CreateBranchFormContentProps } from "@/features/stores/types/create-branch-form.types";
import { getMissingCollectionData } from "@/features/stores/utils/branch-payment-methods.utils";

/**
 * CreateBranchFormContent - Form content for the create branch dialog
 */
export function CreateBranchFormContent({ storeId }: CreateBranchFormContentProps) {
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
        goToNextStep,
        goToPrevStep,
        totalSteps,
    } = useCreateBranchContext();

    /**
     * Validate all steps before submission
     */
    const validateAllSteps = useCallback((): boolean => {
        // Step 1 (Basic Info) must be valid
        if (isStepValid[1] === false) {
            toast.error(t("store.create.branch.validation.incompleteBasicInfo"));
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
        // Other steps are technically optional or placeholders for now
        return true;
    }, [isStepValid, setStep, t, values.paymentMethods]);

    /**
     * Handle form completion - calls createBranchAction
     */
    const handleComplete = useCallback(async () => {
        if (!validateAllSteps()) return;
        if (!storeId) {
            toast.error(t("store.create.branch.validation.storeNotFound"));
            return;
        }

        setIsSubmitting(true);

        startTransition(async () => {
            try {
                // Prepare data for the action based on the form state
                const actionInput = {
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
                    storeId: storeId,
                };

                const result = await createBranchAction(actionInput);

                if (result.hasError) {
                    toast.error(
                        translateMessageKey(
                            result.message,
                            t,
                            t(BRANCH_ERROR_MESSAGES.GENERIC_ERROR),
                            result.messageValues
                        )
                    );
                    return;
                }

                if (values.paymentMethods.some((m) => m.isEnabled) && result.payload) {
                    const branchId = (result.payload as { id: string }).id;
                    // updateBranchPaymentMethodsAction is wrapped in actionWrapper — it
                    // never throws on a business-logic failure (permission, validation),
                    // it returns { hasError: true } instead. A try/catch here silently
                    // ignored that and showed "branch created" success regardless, even
                    // though the payment methods the user configured never got saved
                    // (docs/account-store-branch-lifecycle.md §7).
                    const pmResult = await updateBranchPaymentMethodsAction({ branchId, storeId, methods: values.paymentMethods });
                    if (pmResult.hasError) {
                        toast.error(
                            translateMessageKey(
                                pmResult.message,
                                t,
                                t(BRANCH_ERROR_MESSAGES.GENERIC_ERROR),
                                pmResult.messageValues
                            )
                        );
                        closeDialog();
                        reset();
                        return;
                    }
                }

                toast.success(t(BRANCH_SUCCESS_MESSAGES.CREATED));
                closeDialog();
                reset();
            } catch (error) {
                console.error("Error creating branch:", error);
                toast.error(t(BRANCH_ERROR_MESSAGES.GENERIC_ERROR));
            } finally {
                setIsSubmitting(false);
            }
        });
    }, [values, storeId, setIsSubmitting, closeDialog, reset, validateAllSteps, t]);

    /**
     * Handle exit flow (back on first step)
     */
    const handleExitFlow = useCallback(() => {
        closeDialog();
    }, [closeDialog]);

    useMultiStepFormKeyboard({
        step,
        totalSteps,
        isStepValid,
        onNext: goToNextStep,
        onBack: goToPrevStep,
        onClose: closeDialog,
        onSubmit: handleComplete,
        disabled: isSubmitting,
    });

    return (
        <DialogContent size="lg" className="overflow-hidden flex flex-col p-0 max-h-[90vh]">
            <CreateBranchDialogHeader />

            <div className="flex-1 overflow-hidden px-2 md:px-3 xl:px-6 xl:pb-6 min-h-0">
                <Stepper
                    currentStep={step}
                    onStepChange={setStep}
                    onFinalStepCompleted={handleComplete}
                    onExitFlow={handleExitFlow}
                    stepValidation={isStepValid}
                    isSubmitting={isSubmitting}
                    allowStepClick
                    renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
                    navigationConfig={{
                        backButtonText: t("store.create.branch.navigation.back"),
                        nextButtonText: t("store.create.branch.navigation.next"),
                        completeButtonText: isSubmitting ? t("store.create.branch.navigation.creating") : t("store.create.branch.navigation.submit"),
                        showBackOnFirstStep: true,
                        exitFlowTooltip: t("store.create.branch.navigation.cancel"),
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
        </DialogContent>
    );
}
