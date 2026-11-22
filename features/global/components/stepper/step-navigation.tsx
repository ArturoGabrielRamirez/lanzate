"use client";

import { useTranslations } from "next-intl";

import { ActionButton } from "@/features/global/components/button/action-button";
import { DialogFooter } from "@/features/global/components/dialog/dialog";
import { StepFlowContext } from "@/features/global/contexts/step-flow-context";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import type { StepNavigationProps } from "@/features/global/types";

/**
 * StepNavigation - the footer of a step flow (type C in agent-os/audits/dialog-footers.md):
 * [Cancel] · · · [Back] [Next | Finish], drawn with the shared DialogFooter.
 *
 * - Cancel on the left on every step (icon-only on a phone, so three buttons fit in one row).
 * - Back only when there is somewhere to go: from step 2, or on step 1 when the flow has a
 *   previous screen (canGoBack is true there only with the Stepper's onExitFlow).
 * - Next / Finish on the right; while the step is invalid it says why in a tooltip, and on
 *   desktop a "fill the required fields" hint sits next to the buttons.
 * Buttons inside can also move the flow without an onClick (StepFlowContext).
 */
export function StepNavigation({
  currentStep,
  onBack,
  onNext,
  onComplete,
  onCancel,
  canGoBack,
  canGoNext,
  isLastStep,
  isSubmitting,
  config = {},
  className,
}: StepNavigationProps) {
  const t = useTranslations('global.stepNavigation');
  const isMobile = useIsMobile();
  const {
    backButtonText,
    nextButtonText,
    completeButtonText,
    cancelButtonText,
    backButtonProps = {},
    nextButtonProps = {},
    hideRequiredHint = false,
  } = config;

  const isFirstStep = currentStep === 1;
  const showBack = !isFirstStep || canGoBack;
  const showHint = !canGoNext && !isSubmitting && !hideRequiredHint && !isMobile;

  return (
    <StepFlowContext.Provider value={{ goBack: onBack, goNext: isLastStep ? onComplete : onNext }}>
      <DialogFooter className={className}>
        {onCancel && (
          <ActionButton
            action="cancel"
            label={cancelButtonText ?? t('cancel')}
            onClick={onCancel}
            disabled={isSubmitting}
            iconOnlyOnMobile
            data-footer-align="start"
          />
        )}
        {showHint && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <span className="text-destructive font-bold leading-none">*</span>
            {t('fillRequired')}
          </span>
        )}
        {showBack && (
          <ActionButton
            action="back"
            label={backButtonText ?? t('back')}
            onClick={onBack}
            disabled={!canGoBack || isSubmitting}
            {...backButtonProps}
          />
        )}
        {isLastStep ? (
          <ActionButton
            action="finish"
            label={isSubmitting ? t('processing') : (completeButtonText ?? t('complete'))}
            onClick={onComplete}
            disabled={!canGoNext || isSubmitting}
            isLoading={isSubmitting}
            tooltip={!canGoNext ? t('fillRequired') : undefined}
            {...nextButtonProps}
          />
        ) : (
          <ActionButton
            action="next"
            label={nextButtonText ?? t('next')}
            onClick={onNext}
            disabled={!canGoNext || isSubmitting}
            tooltip={!canGoNext ? t('fillRequired') : undefined}
            {...nextButtonProps}
          />
        )}
      </DialogFooter>
    </StepFlowContext.Provider>
  );
}
