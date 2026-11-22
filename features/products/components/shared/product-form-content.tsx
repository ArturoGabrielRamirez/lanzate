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
import { ProductSectionFooter } from "@/features/products/components/shared/product-section-footer";
import { PRODUCT_FORM_STEPS } from "@/features/products/constants";
import { useCreateProductContext } from "@/features/products/hooks";
import type { ProductFormContentProps } from "@/features/products/types/components";

import type { ReactNode } from "react";

/**
 * ProductFormContent - Shared stepper shell for create and edit product forms.
 *
 * Renders the 4-step form using context from CreateProductContext (populated
 * by either CreateProductProvider or the EditToCreateBridge).
 */
export function ProductFormContent({
  entityId,
  storeId,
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
  stockAdjust,
  sectionStep,
  openAddVariant,
}: ProductFormContentProps) {
  const { step, setStep, isStepValid, closeDialog } = useCreateProductContext();
  // Opciones step (3) has its own inline instruction while picking kind/type —
  // the generic footer hint would be redundant there (nothing to "fill" yet).
  const [isPickingProductKind, setIsPickingProductKind] = useState(false);

  const handleExitFlow = onExitFlow ?? closeDialog;

  const stepElements: Record<number, ReactNode> = {
    [PRODUCT_FORM_STEPS.BASIC_INFO]: <BasicInfoStep storeId={isEditing ? storeId : entityId} excludeProductId={isEditing ? entityId : undefined} />,
    [PRODUCT_FORM_STEPS.MEDIA]: <MediaStep entityId={entityId} deferDeletion={isEditing} />,
    [PRODUCT_FORM_STEPS.OPTIONS_VARIANTS]: (
      <OptionsVariantsStep
        // entityId is the product when editing: the option name suggestions and the branches are the store's
        storeId={isEditing ? storeId : entityId}
        isEditing={isEditing}
        activeBatchQuantitySum={activeBatchQuantitySum}
        canManageStock={canManageStock}
        stockAdjust={stockAdjust}
        onPickingStageChange={setIsPickingProductKind}
        productId={isEditing ? entityId : undefined}
        openAddVariant={openAddVariant}
      />
    ),
    [PRODUCT_FORM_STEPS.CONFIGURATIONS]: <ConfigurationsStep isEditing={isEditing} />,
  };

  // One section only: the step and Cancel / Save, with no stepper to walk through
  if (sectionStep !== undefined) {
    return (
      <>
        {headerComponent}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3">{stepElements[sectionStep]}</div>
        <ProductSectionFooter
          onCancel={handleExitFlow}
          onSave={() => void onComplete()}
          saveDisabled={isSubmitting || !isStepValid[sectionStep]}
          isSubmitting={isSubmitting}
          labels={{ cancel: navigationLabels.cancel, save: navigationLabels.submit, saving: navigationLabels.submitting }}
        />
      </>
    );
  }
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
          // Only a real previous screen makes Back show on step 1 (create: back to the method choice);
          // editing has none, so step 1 has no Back. Cancel: discard the flow when creating, close when editing
          onExitFlow={onExitFlow}
          onCancel={onCancelFlow ?? onDestructiveCancel ?? closeDialog}
          navigationLayout="actions"
          stepValidation={isStepValid}
          isSubmitting={isSubmitting}
          allowStepClick
          renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
          navigationConfig={{
            backButtonText: navigationLabels.back,
            nextButtonText: navigationLabels.next,
            completeButtonText: isSubmitting ? navigationLabels.submitting : navigationLabels.submit,
            cancelButtonText: onCancelFlow ? navigationLabels.cancel : navigationLabels.destructiveCancel ?? navigationLabels.cancel,
            hideRequiredHint: step === 3 && isPickingProductKind,
          }}
          classNames={{
            root: "h-full",
            content: "flex-1 min-h-0",
          }}
        >
          <Step>{stepElements[PRODUCT_FORM_STEPS.BASIC_INFO]}</Step>
          <Step>{stepElements[PRODUCT_FORM_STEPS.MEDIA]}</Step>
          <Step>{stepElements[PRODUCT_FORM_STEPS.OPTIONS_VARIANTS]}</Step>
          <Step>{stepElements[PRODUCT_FORM_STEPS.CONFIGURATIONS]}</Step>
        </Stepper>
      </div>
    </>
  );
}
