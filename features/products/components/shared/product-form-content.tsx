"use client";

import { useState } from "react";

import { Stepper, Step } from "@/features/global/components/stepper";
import { CustomStepIndicator } from "@/features/products/components/create-form/custom-step-indicator";
import {
  BasicInfoStep,
  OptionsVariantsStep,
  ConfigurationsStep,
} from "@/features/products/components/create-form/steps/index";
import { MediaStep } from "@/features/products/components/create-form/steps/media-step";
import { useCreateProductContext } from "@/features/products/hooks";
import type { ProductFormContentProps } from "@/features/products/types/components";

/**
 * ProductFormContent - Shared stepper shell for create and edit product forms.
 *
 * Renders the 4-step form using context from CreateProductContext (populated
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
  isEditing = false,
  activeBatchQuantitySum,
  canManageStock = false,
}: ProductFormContentProps) {
  const { step, setStep, isStepValid, closeDialog } = useCreateProductContext();
  // Opciones step (3) has its own inline instruction while picking kind/type —
  // the generic footer hint would be redundant there (nothing to "fill" yet).
  const [isPickingProductKind, setIsPickingProductKind] = useState(false);

  const handleExitFlow = onExitFlow ?? closeDialog;
  // No fallback here (unlike handleExitFlow) — this powers a second, separate
  // "cancel" button shown from step 2 onward. Only render it when a caller
  // explicitly opts in by passing onCancelFlow; otherwise Stepper gets
  // undefined and skips it, since the Back button already covers exiting.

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
            hideRequiredHint: step === 3 && isPickingProductKind,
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
            <OptionsVariantsStep
              storeId={entityId}
              isEditing={isEditing}
              activeBatchQuantitySum={activeBatchQuantitySum}
              onPickingStageChange={setIsPickingProductKind}
              productId={isEditing ? entityId : undefined}
              canManageStock={canManageStock}
            />
          </Step>
          <Step>
            <ConfigurationsStep isEditing={isEditing} />
          </Step>
        </Stepper>
      </div>
    </>
  );
}
