"use client";

import { Children, useState, useCallback, useEffect, useRef, Fragment } from "react";

import { StepConnector } from "@/features/global/components/stepper/step-connector";
import { StepContentWrapper } from "@/features/global/components/stepper/step-content-wrapper";
import { StepIndicator } from "@/features/global/components/stepper/step-indicator";
import { StepNavigation } from "@/features/global/components/stepper/step-navigation";
import "@/features/global/components/stepper/stepper.css";
import type { StepperProps, StepStatus } from "@/features/global/types";
import { getNextVisibleStep } from "@/features/global/utils/step-navigation";
import { Separator } from "@/features/shadcn/components/ui/separator";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Stepper - main orchestrator component for multi-step forms
 *
 * Fully controlled component that manages step navigation,
 * indicators, animations, and navigation buttons.
 *
 * @example
 * const [step, setStep] = useState(1);
 * const [validation, setValidation] = useState({});
 *
 * <Stepper
 *   currentStep={step}
 *   onStepChange={setStep}
 *   stepValidation={validation}
 *   steps={[
 *     { id: "info", label: "Basic Info" },
 *     { id: "media", label: "Media" },
 *   ]}
 * >
 *   <Step>Step 1 content</Step>
 *   <Step>Step 2 content</Step>
 * </Stepper>
 */
export function Stepper({
  children,
  currentStep,
  onStepChange,
  onFinalStepCompleted,
  onExitFlow,
  onCancel,
  onDestructiveCancel,
  steps,
  hiddenSteps = [],
  orientation = "horizontal",
  showIndicators = true,
  showConnectors = true,
  showNavigation = true,
  renderStepIndicator,
  allowStepClick = false,
  stepValidation = {},
  classNames = {},
  navigationConfig = {},
  disableAnimations = false,
  isSubmitting = false,
  navigationLayout = "legacy",
  className,
  ...rest
}: StepperProps) {
  const [direction, setDirection] = useState<number>(0);
  // Synchronous lock against double-click/double-Enter firing onFinalStepCompleted
  // twice before the caller's async isSubmitting state has a chance to re-render
  // and disable the button. Resets once the caller reports isSubmitting === false
  // again (either the flow closed/unmounted, or submission failed and can retry).
  const isCompletingRef = useRef(false);

  useEffect(() => {
    if (!isSubmitting) isCompletingRef.current = false;
  }, [isSubmitting]);
  const stepsArray = Children.toArray(children);
  const totalSteps = stepsArray.length;
  const isCompleted = currentStep > totalSteps;
  const isLastStep = currentStep === totalSteps;

  /**
   * Get the status of a step based on its position and validation
   */
  const getStepStatus = useCallback(
    (stepNumber: number): StepStatus => {
      if (stepValidation[stepNumber] === false) return "error";
      if (stepNumber === currentStep) return "active";
      if (stepNumber < currentStep) return "complete";
      return "inactive";
    },
    [currentStep, stepValidation]
  );

  /**
   * Handle clicking on a step indicator
   */
  const handleStepClick = useCallback(
    (clickedStep: number) => {
      if (!allowStepClick) return;
      // Only allow clicking on completed steps or current step
      if (clickedStep <= currentStep) {
        setDirection(clickedStep > currentStep ? -1 : 1);
        onStepChange?.(clickedStep);
      }
    },
    [allowStepClick, currentStep, onStepChange]
  );

  /**
   * Handle back navigation — skips over hiddenSteps
   */
  const handleBack = useCallback(() => {
    const prev = getNextVisibleStep(currentStep, -1, totalSteps, hiddenSteps);
    if (prev >= 1) {
      setDirection(1);
      onStepChange?.(prev);
    } else if (onExitFlow) {
      onExitFlow();
    }
  }, [currentStep, totalSteps, hiddenSteps, onStepChange, onExitFlow]);

  /**
   * Handle next navigation — skips over hiddenSteps
   */
  const handleNext = useCallback(() => {
    if (isLastStep || stepValidation[currentStep] === false) return;
    const next = getNextVisibleStep(currentStep, 1, totalSteps, hiddenSteps);
    if (next <= totalSteps) {
      setDirection(-1);
      onStepChange?.(next);
    }
  }, [isLastStep, currentStep, totalSteps, hiddenSteps, stepValidation, onStepChange]);

  /**
   * Handle form completion
   */
  const handleComplete = useCallback(() => {
    if (isCompletingRef.current || isSubmitting) return;
    if (stepValidation[currentStep] !== false) {
      isCompletingRef.current = true;
      setDirection(-1);
      onFinalStepCompleted?.();
    }
  }, [currentStep, stepValidation, onFinalStepCompleted, isSubmitting]);

  /**
   * Render step indicators with optional connectors
   */
  const renderIndicators = () => {
    const hiddenStepsSet = new Set(hiddenSteps);
    const visibleStepNumbers = Array.from(
      { length: totalSteps },
      (_, index) => index + 1
    ).filter((stepNumber) => !hiddenStepsSet.has(stepNumber));

    return (
    <div
      className={cn(
        "step-indicator-row",
        orientation === "vertical" && "vertical",
        classNames.indicatorContainer
      )}
    >
      {visibleStepNumbers.map((stepNumber, index) => {
        const status = getStepStatus(stepNumber);
        const config = steps?.[stepNumber - 1];
        const isNotLastStep = index < visibleStepNumbers.length - 1;

        return (
          <Fragment key={stepNumber}>
            {renderStepIndicator ? (
              renderStepIndicator({
                step: stepNumber,
                currentStep,
                status,
                config,
                onStepClick: handleStepClick,
                disabled: !allowStepClick || stepNumber > currentStep,
              })
            ) : (
              <StepIndicator
                step={stepNumber}
                currentStep={currentStep}
                status={status}
                config={config}
                onClickStep={allowStepClick ? handleStepClick : undefined}
                disabled={!allowStepClick || stepNumber > currentStep}
                className={classNames.indicator}
              />
            )}
            {showConnectors && isNotLastStep && (
              <StepConnector
                isComplete={stepNumber < currentStep}
                orientation={orientation}
                className={classNames.connector}
              />
            )}
          </Fragment>
        );
      })}
    </div>
    );
  };

  return (
    <div className={cn("stepper-root", classNames.root, className)} {...rest}>
      {/* Step indicators - always at top */}
      {showIndicators && (
        <div className="step-circle-container">
          {renderIndicators()}
        </div>
      )}

      {/* Step content */}
      <StepContentWrapper
        isCompleted={isCompleted}
        currentStep={currentStep}
        direction={direction}
        className={classNames.content}
        disableAnimations={disableAnimations}
      >
        <div className="w-full overflow-x-hidden overflow-y-auto max-h-[calc(90dvh-20rem)] md:max-h-[clamp(10rem,calc(90dvh-24.5rem),25rem)]">
          {stepsArray[currentStep - 1]}
        </div>
      </StepContentWrapper>

      {/* Navigation section */}
      {!isCompleted && showNavigation && (
        <>
          {navigationLayout === "legacy" && <Separator />}
          <StepNavigation
            layout={navigationLayout}
            currentStep={currentStep}
            totalSteps={totalSteps}
            onBack={handleBack}
            onNext={handleNext}
            onComplete={handleComplete}
            onCancel={onCancel}
            onDestructiveCancel={onDestructiveCancel}
            canGoBack={currentStep > 1 || !!onExitFlow}
            canGoNext={stepValidation[currentStep] !== false}
            isLastStep={isLastStep}
            isSubmitting={isSubmitting}
            config={navigationConfig}
            className={classNames.navigation}
          />
        </>
      )}
    </div>
  );
}
