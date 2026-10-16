"use client";

import { useEffect } from "react";

import { Stepper, Step } from "@/features/global/components/stepper";
import { CustomStepIndicator } from "@/features/products/components/create-form/custom-step-indicator";
import {
  BasicInfoStep,
  OptionsVariantsStep,
  TypeSpecificStep,
  ConfigurationsStep,
} from "@/features/products/components/create-form/steps/index";
import { MediaStep } from "@/features/products/components/create-form/steps/media-step";
import { useCreateProductContext } from "@/features/products/hooks";
import type { ProductFormContentProps } from "@/features/products/types/components";

/**
 * ProductFormContent - Shared stepper shell for create and edit product forms.
 *
 * Renders the 5-step form using context from CreateProductContext (populated
 * by either CreateProductProvider or the EditToCreateBridge).
 */
export function ProductFormContent({
  entityId,
  onExitFlow,
  onCancelFlow,
  onDestructiveCancel,
  onComplete,
  isSubmitting,
  navigationLabels,
  headerComponent,
}: ProductFormContentProps) {
  const { step, setStep, isStepValid, closeDialog, values } = useCreateProductContext();

  const handleExitFlow = onExitFlow ?? closeDialog;
  // No fallback here (unlike handleExitFlow) — this powers a second, separate
  // "cancel" button shown from step 2 onward. Only render it when a caller
  // explicitly opts in by passing onCancelFlow; otherwise Stepper gets
  // undefined and skips it, since the Back button already covers exiting.

  // TypeSpecificStep (step 4) only applies to products without variants —
  // physical/digital fields are set per-variant afterward, on the variant detail page.
  const hasVariants = values.variants.hasVariants;
  const hiddenSteps = hasVariants ? [4] : [];

  // Safety net: normal navigation always skips step 4 when hasVariants, but
  // guard against ever landing there directly (e.g. a future setStep(4) call).
  useEffect(() => {
    if (hasVariants && step === 4) {
      setStep(5);
    }
  }, [hasVariants, step, setStep]);

  return (
    <>
      {headerComponent}

      <div className="flex-1 overflow-hidden px-3 xl:pb-6 min-h-0">
        <Stepper
          currentStep={step}
          onStepChange={setStep}
          onFinalStepCompleted={onComplete}
          onExitFlow={handleExitFlow}
          onCancel={onCancelFlow}
          onDestructiveCancel={onDestructiveCancel}
          hiddenSteps={hiddenSteps}
          stepValidation={isStepValid}
          isSubmitting={isSubmitting}
          allowStepClick
          renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
          navigationConfig={{
            backButtonText: navigationLabels.back,
            nextButtonText: navigationLabels.next,
            completeButtonText: isSubmitting ? navigationLabels.submitting : navigationLabels.submit,
            cancelButtonText: navigationLabels.cancel,
            destructiveCancelButtonText: navigationLabels.destructiveCancel,
            showBackOnFirstStep: true,
            exitFlowTooltip: navigationLabels.exitTooltip,
          }}
          classNames={{
            root: "h-full",
            content: "flex-1 min-h-0",
          }}
        >
          <Step>
            <BasicInfoStep storeId={entityId} />
          </Step>
          <Step>
            <MediaStep entityId={entityId} />
          </Step>
          <Step>
            <OptionsVariantsStep storeId={entityId} />
          </Step>
          <Step>
            <TypeSpecificStep />
          </Step>
          <Step>
            <ConfigurationsStep />
          </Step>
        </Stepper>
      </div>
    </>
  );
}
