"use client";

import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import {
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Stepper, Step } from "@/features/global/components/stepper";
import { createStoreAction } from "@/features/stores/actions/create-store.action";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { CustomStepIndicator, STORE_STEP_CONFIGS } from "@/features/stores/components/create-store-form/custom-step-indicator";
import {
    StoreBasicInfoStep,
    StoreContactStep,
    StoreSettingsStep,
} from "@/features/stores/components/create-store-form/steps";
import { STORE_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES } from "@/features/stores/constants";

/**
 * CreateStoreFormContent - Form content for the create store dialog
 */
export function CreateStoreFormContent() {
    const t = useTranslations();
    const {
        step,
        setStep,
        isStepValid,
        closeDialog,
        resetForm,
        setIsSubmitting,
        isSubmitting,
        values,
    } = useCreateStoreContext();

    /**
     * Validate current step before submission or next step
     */
    const validateAllSteps = useCallback((): boolean => {
        if (!isStepValid[1]) {
            toast.error("Completa la información básica de la tienda");
            setStep(1);
            return false;
        }
        return true;
    }, [isStepValid, setStep]);

    /**
     * Handle form completion - calls createStoreAction
     */
    const handleComplete = useCallback(async () => {
        if (!validateAllSteps()) return;

        setIsSubmitting(true);

        startTransition(async () => {
            try {
                // Prepare data for the action based on the form state
                const actionInput = {
                    name: values.basicInfo.name,
                    subdomain: values.basicInfo.subdomain.toLowerCase(),
                    description: values.basicInfo.description || undefined,
                    phone: values.contact.phone || null,
                    email: values.contact.email || null,
                };

                const result = await createStoreAction(actionInput);

                if (result.hasError) {
                    toast.error(result.message || t(STORE_ERROR_MESSAGES.GENERIC_ERROR));
                    return;
                }

                toast.success(t(STORE_SUCCESS_MESSAGES.CREATED));
                closeDialog();
                resetForm();
            } catch (error) {
                console.error("Error creating store:", error);
                toast.error(t(STORE_ERROR_MESSAGES.GENERIC_ERROR));
            } finally {
                setIsSubmitting(false);
            }
        });
    }, [values, setIsSubmitting, closeDialog, resetForm, validateAllSteps, t]);

    /**
     * Handle exit flow (back on first step)
     */
    const handleExitFlow = useCallback(() => {
        closeDialog();
    }, [closeDialog]);

    return (
        <DialogContent size="lg" className="overflow-hidden flex flex-col p-0 max-h-[90vh] h-fit inset-0 max-sm:transform-none max-sm:top-0 max-sm:left-0 max-sm:translate-none sm:top-1/2 sm:left-1/2">
            <DialogHeader className="px-6 pt-6 pb-2">
                <DialogTitle>Crear Tu Tienda</DialogTitle>
            </DialogHeader>

            <div className="flex-1 overflow-hidden px-2 md:px-3 xl:px-6 xl:pb-6 min-h-0">
                <Stepper
                    currentStep={step}
                    onStepChange={setStep}
                    onFinalStepCompleted={handleComplete}
                    onExitFlow={handleExitFlow}
                    steps={STORE_STEP_CONFIGS}
                    stepValidation={isStepValid}
                    allowStepClick
                    renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
                    navigationConfig={{
                        backButtonText: "Anterior",
                        nextButtonText: "Siguiente",
                        completeButtonText: isSubmitting ? "Creando..." : "Crear Tienda",
                        showBackOnFirstStep: true,
                        exitFlowTooltip: "Cancelar y cerrar",
                    }}
                    classNames={{
                        root: "h-full",
                        content: "flex-1 min-h-0",
                    }}
                >
                    <Step>
                        <StoreBasicInfoStep />
                    </Step>
                    <Step>
                        <StoreContactStep />
                    </Step>
                    <Step>
                        <StoreSettingsStep />
                    </Step>
                </Stepper>
            </div>
        </DialogContent>
    );
}
