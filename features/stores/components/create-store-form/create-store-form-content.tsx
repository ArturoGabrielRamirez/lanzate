"use client";

import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import { DialogContent } from "@/features/global/components/dialog/dialog";
import { Stepper, Step } from "@/features/global/components/stepper";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { createStoreAction } from "@/features/stores/actions/create-store.action";
import { CreateStoreDialogHeader } from "@/features/stores/components/create-store-form/create-store-dialog-header";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { CustomStepIndicator } from "@/features/stores/components/create-store-form/custom-step-indicator";
import {
    StoreBasicInfoStep,
    StoreMediaStep,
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
        reset,
        setIsSubmitting,
        isSubmitting,
        values,
    } = useCreateStoreContext();

    /**
     * Validate current step before submission or next step
     */
    const validateAllSteps = useCallback((): boolean => {
        if (!isStepValid[1]) {
            toast.error(t("store.create.form.validation.incompleteBasicInfo"));
            setStep(1);
            return false;
        }
        return true;
    }, [isStepValid, setStep, t]);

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
                    logoUrl: values.media.logo.filter((i) => i.status === 'uploaded')[0]?.url ?? null,
                    coverImage: values.media.banner.filter((i) => i.status === 'uploaded')[0]?.url ?? null,
                };

                const result = await createStoreAction(actionInput);

                if (result.hasError) {
                    toast.error(
                        translateMessageKey(
                            result.message,
                            t,
                            t(STORE_ERROR_MESSAGES.GENERIC_ERROR),
                            result.messageValues
                        )
                    );
                    return;
                }

                toast.success(t(STORE_SUCCESS_MESSAGES.CREATED));
                closeDialog();
                reset();
            } catch (error) {
                // Next.js redirect() throws internally with a NEXT_REDIRECT digest — let it propagate
                if (error && typeof error === 'object' && 'digest' in error &&
                    String((error as { digest: string }).digest).startsWith('NEXT_REDIRECT')) {
                    throw error;
                }
                console.error("Error creating store:", error);
                toast.error(t(STORE_ERROR_MESSAGES.GENERIC_ERROR));
            } finally {
                setIsSubmitting(false);
            }
        });
    }, [values, setIsSubmitting, closeDialog, reset, validateAllSteps, t]);

    /**
     * Handle exit flow (back on first step)
     */
    const handleExitFlow = useCallback(() => {
        closeDialog();
    }, [closeDialog]);

    return (
        <DialogContent size="lg" className="overflow-hidden flex flex-col p-0">
            <CreateStoreDialogHeader />

            <div className="flex-1 overflow-hidden px-2 md:px-3 xl:px-6 xl:pb-6 min-h-0">
                <Stepper
                    currentStep={step}
                    onStepChange={setStep}
                    onFinalStepCompleted={handleComplete}
                    onExitFlow={handleExitFlow}
                    stepValidation={isStepValid}
                    allowStepClick
                    renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
                    navigationConfig={{
                        backButtonText: t("store.create.form.navigation.back"),
                        nextButtonText: t("store.create.form.navigation.next"),
                        completeButtonText: isSubmitting ? t("store.create.form.navigation.creating") : t("store.create.form.navigation.submit"),
                        showBackOnFirstStep: true,
                        exitFlowTooltip: t("store.create.form.navigation.cancel"),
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
                        <StoreMediaStep />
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
