"use client";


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
  const { step, setStep, isStepValid, closeDialog } = useCreateProductContext();

  const handleExitFlow = onExitFlow ?? closeDialog;
  const handleCancelFlow = onCancelFlow ?? closeDialog;

  return (
    <>
      {headerComponent}

      <div className="flex-1 overflow-hidden px-3 xl:pb-6 min-h-0">
        <Stepper
          currentStep={step}
          onStepChange={setStep}
          onFinalStepCompleted={onComplete}
          onExitFlow={handleExitFlow}
          onCancel={handleCancelFlow}
          onDestructiveCancel={onDestructiveCancel}
          stepValidation={isStepValid}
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
            <BasicInfoStep />
          </Step>
          <Step>
            <MediaStep entityId={entityId} />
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
    </>
  );
}
