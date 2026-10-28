"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { startTransition, useCallback, useState } from "react";
import { toast } from "sonner";

import { deleteMediaAction } from "@/features/global/actions/media/delete-media.action";
import { DialogContent } from "@/features/global/components/dialog/dialog";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { Stepper, Step } from "@/features/global/components/stepper";
import { GLOBAL_PRISMA_MESSAGES } from "@/features/global/constants";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { createStoreAction } from "@/features/stores/actions/create-store.action";
import { CreateStoreDialogHeader } from "@/features/stores/components/create-store-form/create-store-dialog-header";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { CustomStepIndicator } from "@/features/stores/components/create-store-form/custom-step-indicator";
import {
    StoreBasicInfoStep,
    StoreMediaStep,
    StoreContactStep,
    StoreFulfillmentStep,
    StoreSettingsStep,
} from "@/features/stores/components/create-store-form/steps";
import { STORE_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES } from "@/features/stores/constants";

/**
 * CreateStoreFormContent - Form content for the create store dialog
 */
export function CreateStoreFormContent() {
    const t = useTranslations();
    const locale = useLocale();
    const router = useRouter();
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

    const [redirecting, setRedirecting] = useState(false);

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
                    supportsDelivery: values.fulfillment.supportsDelivery,
                    supportsPickup: values.fulfillment.supportsPickup,
                    deliveryFlatRate: values.fulfillment.deliveryFlatRate,
                    deliveryFreeAbove: values.fulfillment.deliveryFreeAbove,
                    storefrontEnabled: values.settings.isPublic,
                    taxRate: values.settings.taxRate,
                };

                const result = await createStoreAction(actionInput);

                if (result.hasError) {
                    // Unique constraint on subdomain surfaces as a generic Prisma error —
                    // send the user back to step 1 (where the field lives) with a message
                    // that actually names the problem, instead of a generic toast left on
                    // whatever step they were submitting from.
                    const isDuplicateSubdomain =
                        result.message === GLOBAL_PRISMA_MESSAGES.UNIQUE_CONSTRAINT &&
                        result.messageValues?.field === "subdomain";

                    if (isDuplicateSubdomain) {
                        setStep(1);
                        toast.error(t("validation.store.subdomain.taken"));
                        return;
                    }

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
                reset();
                setRedirecting(true);
                router.push(`/${locale}/stores/${result.payload?.subdomain}`);
            } catch (error) {
                console.error("Error creating store:", error);
                toast.error(t(STORE_ERROR_MESSAGES.GENERIC_ERROR));
            } finally {
                setIsSubmitting(false);
            }
        });
    }, [values, setIsSubmitting, closeDialog, reset, validateAllSteps, setStep, t]);

    /**
     * Handle exit flow (back on first step)
     *
     * Best-effort cleanup: the store doesn't exist yet, so any logo/banner
     * already uploaded to Supabase Storage would otherwise be orphaned.
     */
    const handleExitFlow = useCallback(() => {
        const uploadedLogo = values.media.logo.filter((item) => item.status === 'uploaded');
        const uploadedBanner = values.media.banner.filter((item) => item.status === 'uploaded');

        for (const item of uploadedLogo) {
            deleteMediaAction({ url: item.url, uploadType: 'store-logo' }).catch((err) =>
                console.error('CreateStoreFormContent: failed to clean up orphaned logo', err)
            );
        }

        for (const item of uploadedBanner) {
            deleteMediaAction({ url: item.url, uploadType: 'store-banner' }).catch((err) =>
                console.error('CreateStoreFormContent: failed to clean up orphaned banner', err)
            );
        }

        closeDialog();
    }, [closeDialog, values.media]);

    return (
        <DialogContent size="lg" className="overflow-hidden flex flex-col p-0">
            {!redirecting && <CreateStoreDialogHeader />}

            {redirecting && (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
                    <Spinner size="lg" className="text-primary" />
                    <p className="text-sm text-muted-foreground">{t("store.create.form.messages.redirecting")}</p>
                </div>
            )}

            <div className={redirecting ? "hidden" : "flex-1 overflow-hidden px-2 md:px-3 xl:px-6 xl:pb-6 min-h-0"}>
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
                        <StoreFulfillmentStep />
                    </Step>
                    <Step>
                        <StoreSettingsStep />
                    </Step>
                </Stepper>
            </div>
        </DialogContent>
    );
}
