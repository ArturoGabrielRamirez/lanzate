"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { startTransition, useCallback, useContext, useState } from "react";
import { toast } from "sonner";

import { DialogContent } from "@/features/global/components/dialog/dialog";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { Stepper, Step } from "@/features/global/components/stepper";
import { Text } from "@/features/global/components/typography/text/text";
import { GLOBAL_PRISMA_MESSAGES } from "@/features/global/constants";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { OnboardingUserContext } from "@/features/onboarding/contexts/onboarding-user-context";
import { GUIDE_IDS, guideStorageId } from "@/features/onboarding/guides/constants/guide-ids.constants";
import { useStoreCreatedGuide } from "@/features/onboarding/guides/providers/store-created-guide-provider";
import { isOnboardingCompleted } from "@/features/onboarding/utils/onboarding-storage";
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
import { STORE_ERROR_MESSAGES } from "@/features/stores/constants";
import type { CreateStoreFormContentProps } from "@/features/stores/types/components";

/**
 * CreateStoreFormContent - Form content for the create store dialog
 */
export function CreateStoreFormContent({ onCreated }: CreateStoreFormContentProps) {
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

    const { userId, hasOwnStore } = useContext(OnboardingUserContext);
    const { reserveStoreCreated, cancelStoreCreated, showStoreCreated, releaseOnNavigation } = useStoreCreatedGuide();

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

        // Decided BEFORE the action: creating the store revalidates the dashboard and `hasOwnStore`
        // turns true with it. The first store takes the turn in the guide manager up front, so no
        // tour starts on top of the "store ready" screen; with the flag set it takes the short path.
        const isFirstStore = !hasOwnStore;
        const showScreen = isFirstStore && !isOnboardingCompleted(guideStorageId(GUIDE_IDS.storeCreated), userId);
        if (isFirstStore) reserveStoreCreated();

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

                    if (isFirstStore) cancelStoreCreated();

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

                onCreated?.();
                reset();

                if (showScreen && result.payload) {
                    // First store: the screen lives in the shell (it survives the revalidation) and
                    // does not redirect by itself.
                    closeDialog();
                    showStoreCreated({ name: result.payload.name, subdomain: result.payload.subdomain });
                    return;
                }

                toast.success(t("store.create.form.messages.createdWithBranch"));
                setRedirecting(true);
                router.push(`/${locale}/stores/${result.payload?.subdomain}`);
                // Short path of the first store: keep the turn until the route changes.
                if (isFirstStore) releaseOnNavigation();
            } catch (error) {
                console.error("Error creating store:", error);
                if (isFirstStore) cancelStoreCreated();
                toast.error(t(STORE_ERROR_MESSAGES.GENERIC_ERROR));
            } finally {
                setIsSubmitting(false);
            }
        });
    }, [
        values, setIsSubmitting, closeDialog, reset, validateAllSteps, setStep, t, onCreated, router, locale,
        hasOwnStore, userId, reserveStoreCreated, cancelStoreCreated, showStoreCreated, releaseOnNavigation,
    ]);

    return (
        <DialogContent size="lg" scroll="own" className="p-0">
            {!redirecting && <CreateStoreDialogHeader />}

            {redirecting && (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
                    <Spinner size="lg" className="text-primary" />
                    <Text size="xs">{t("store.create.form.messages.redirecting")}</Text>
                </div>
            )}

            <div className={redirecting ? "hidden" : "flex-1 overflow-hidden px-2 md:px-3 xl:px-6 lg:pb-6 min-h-0"}>
                <Stepper
                    currentStep={step}
                    onStepChange={setStep}
                    onFinalStepCompleted={handleComplete}
                    onCancel={closeDialog}
                    stepValidation={isStepValid}
                    isSubmitting={isSubmitting}
                    allowStepClick
                    renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
                    navigationConfig={{
                        backButtonText: t("store.create.form.navigation.back"),
                        nextButtonText: t("store.create.form.navigation.next"),
                        completeButtonText: isSubmitting ? t("store.create.form.navigation.creating") : t("store.create.form.navigation.submit"),
                        cancelButtonText: t("store.create.form.navigation.cancel"),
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
