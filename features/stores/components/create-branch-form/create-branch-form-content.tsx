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
import { createBranchAction } from "@/features/stores/actions/create-branch.action";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { CustomStepIndicator, STEP_CONFIGS } from "@/features/stores/components/create-branch-form/custom-step-indicator";
import {
    BasicInfoStep,
    ContactStep,
    AddressStep,
    InventoryStep,
} from "@/features/stores/components/create-branch-form/steps";
import { STORE_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES } from "@/features/stores/constants";
import type { CreateBranchFormContentProps } from "@/features/stores/types/create-branch-form.types";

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
        resetForm,
        setIsSubmitting,
        isSubmitting,
        values,
    } = useCreateBranchContext();

    /**
     * Validate all steps before submission
     */
    const validateAllSteps = useCallback((): boolean => {
        // Step 1 (Basic Info) must be valid
        if (!isStepValid[1]) {
            toast.error("Completa la información básica de la sucursal");
            setStep(1);
            return false;
        }
        // Other steps are technically optional or placeholders for now
        return true;
    }, [isStepValid, setStep]);

    /**
     * Handle form completion - calls createBranchAction
     */
    const handleComplete = useCallback(async () => {
        if (!validateAllSteps()) return;
        if (!storeId) {
            toast.error("No se encontró la tienda");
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
                    storeId: storeId,
                };

                const result = await createBranchAction(actionInput);

                if (result.hasError) {
                    toast.error(result.message || t(STORE_ERROR_MESSAGES.GENERIC_ERROR));
                    return;
                }

                toast.success(t(STORE_SUCCESS_MESSAGES.CREATED));
                closeDialog();
                resetForm();
            } catch (error) {
                console.error("Error creating branch:", error);
                toast.error(t(STORE_ERROR_MESSAGES.GENERIC_ERROR));
            } finally {
                setIsSubmitting(false);
            }
        });
    }, [values, storeId, setIsSubmitting, closeDialog, resetForm, validateAllSteps, t]);

    /**
     * Handle exit flow (back on first step)
     */
    const handleExitFlow = useCallback(() => {
        closeDialog();
    }, [closeDialog]);

    return (
        <DialogContent size="lg" className="overflow-hidden flex flex-col p-0 max-h-[90vh] h-fit inset-0 max-sm:transform-none max-sm:top-0 max-sm:left-0 max-sm:translate-none sm:top-1/2 sm:left-1/2">
            <DialogHeader className="px-6 pt-6 pb-2">
                <DialogTitle>Crear Nueva Sucursal</DialogTitle>
            </DialogHeader>

            <div className="flex-1 overflow-hidden px-2 md:px-3 xl:px-6 xl:pb-6 min-h-0">
                <Stepper
                    currentStep={step}
                    onStepChange={setStep}
                    onFinalStepCompleted={handleComplete}
                    onExitFlow={handleExitFlow}
                    steps={STEP_CONFIGS}
                    stepValidation={isStepValid}
                    allowStepClick
                    renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
                    navigationConfig={{
                        backButtonText: "Anterior",
                        nextButtonText: "Siguiente",
                        completeButtonText: isSubmitting ? "Creando..." : "Crear Sucursal",
                        showBackOnFirstStep: true,
                        exitFlowTooltip: "Cancelar y cerrar",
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
                </Stepper>
            </div>
        </DialogContent>
    );
}
