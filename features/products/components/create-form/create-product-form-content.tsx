"use client";

import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import { DialogContent } from "@/features/global/components/dialog/dialog";
import { Stepper, Step } from "@/features/global/components/stepper";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { createProductAction } from "@/features/products/actions";
import { CreateProductDialogHeader } from "@/features/products/components/create-form/create-product-dialog-header";
import { CustomStepIndicator } from "@/features/products/components/create-form/custom-step-indicator";
import {
  BasicInfoStep,
  MediaStep,
  OptionsVariantsStep,
  TypeSpecificStep,
  ConfigurationsStep,
} from "@/features/products/components/create-form/steps/index";
import { PRODUCT_SUCCESS_MESSAGES, PRODUCT_ERROR_MESSAGES } from "@/features/products/constants";
import { useCreateProductContext } from "@/features/products/hooks";
import type { CreateProductFormContentProps } from "@/features/products/types";
import { mapFormStateToActionInput } from "@/features/products/utils";

/**
 * CreateProductFormContent - Form content for the create product dialog
 *
 * Contains the multi-step form with all product creation steps.
 * Uses the CreateProductContext for state management.
 * Integrates with createProductAction for real product creation.
 */
export function CreateProductFormContent({ storeId, onGoBack }: CreateProductFormContentProps) {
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
  } = useCreateProductContext();

  /**
   * Validate all steps before submission
   */
  const validateAllSteps = useCallback((): boolean => {
    // Step 1 (Basic Info) must be valid
    if (!isStepValid[1]) {
      toast.error(t("products.create.validation.incompleteBasicInfo"));
      setStep(1);
      return false;
    }
    // Step 2 (Media) is optional, always valid
    // Step 3 (Variants) - if has variants, must have at least one valid
    if (!isStepValid[3]) {
      toast.error(t("products.create.validation.incompleteVariants"));
      setStep(3);
      return false;
    }
    // Step 4 (Type Specific) is optional
    // Step 5 (Configurations) is optional, always valid
    return true;
  }, [isStepValid, setStep, t]);

  /**
   * Handle form completion - calls createProductAction
   */
  const handleComplete = useCallback(async () => {
    if (!validateAllSteps()) return;
    if (!storeId) {
      toast.error(t("products.create.validation.storeNotFound"));
      return;
    }

    setIsSubmitting(true);

    startTransition(async () => {

      try {
        const actionInput = mapFormStateToActionInput(values, storeId);
        const result = await createProductAction(actionInput);

        if (result.hasError) {
          toast.error(
            translateMessageKey(
              result.message,
              t,
              t(PRODUCT_ERROR_MESSAGES.CREATE_FAILED),
              result.messageValues
            )
          );
          return;
        }

        toast.success(t(PRODUCT_SUCCESS_MESSAGES.CREATE));
        closeDialog();
        reset();
      } catch {
        toast.error(t(PRODUCT_ERROR_MESSAGES.CREATE_FAILED));
      } finally {
        setIsSubmitting(false);
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, storeId, setIsSubmitting, closeDialog, reset, validateAllSteps]);

  /**
   * Handle exit flow (back on first step)
   */
  const handleExitFlow = useCallback(() => {
    onGoBack();
  }, [onGoBack]);

  return (
    <DialogContent size="xl" className="overflow-hidden">
      <CreateProductDialogHeader />

      <div className="flex-1 overflow-hidden px-3 xl:pb-6 min-h-0">
        <Stepper
          currentStep={step}
          onStepChange={setStep}
          onFinalStepCompleted={handleComplete}
          onExitFlow={handleExitFlow}
          onCancel={closeDialog}
          stepValidation={isStepValid}
          allowStepClick
          renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
          navigationConfig={{
            backButtonText: t("products.create.navigation.back"),
            nextButtonText: t("products.create.navigation.next"),
            completeButtonText: isSubmitting ? t("products.create.navigation.creating") : t("products.create.navigation.submit"),
            cancelButtonText: t("products.create.navigation.back"),
            showBackOnFirstStep: true,
            exitFlowTooltip: t("products.create.navigation.cancel"),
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
            <MediaStep storeId={storeId} />
          </Step>
          <Step>
            <OptionsVariantsStep />
          </Step>
          <Step>
            <TypeSpecificStep />
          </Step>
          <Step>
            <ConfigurationsStep />
          </Step>
        </Stepper>
      </div>
    </DialogContent>
  );
}
