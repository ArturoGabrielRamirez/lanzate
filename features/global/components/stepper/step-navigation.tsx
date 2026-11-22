"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { ActionButton } from "@/features/global/components/button/action-button";
import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import { DialogFooter } from "@/features/global/components/dialog/dialog";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { StepFlowContext } from "@/features/global/contexts/step-flow-context";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import type { StepNavigationProps } from "@/features/global/types";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * StepNavigation - back/next navigation buttons for the stepper
 *
 * Handles navigation state, disabled states, and completion
 */
export function StepNavigation({
  currentStep,
  onBack,
  onNext,
  onComplete,
  onCancel,
  onDestructiveCancel,
  canGoBack,
  canGoNext,
  isLastStep,
  isSubmitting,
  config = {},
  className,
  layout = "legacy",
}: StepNavigationProps) {
  const t = useTranslations('global.stepNavigation');
  const isMobile = useIsMobile();
  const {
    backButtonText,
    nextButtonText,
    completeButtonText,
    cancelButtonText,
    destructiveCancelButtonText,
    showBackOnFirstStep = true,
    exitFlowTooltip,
    backButtonProps = {},
    nextButtonProps = {},
    hideRequiredHint = false,
  } = config;
  const resolvedBack     = backButtonText     ?? t('back');
  const resolvedNext     = nextButtonText     ?? t('next');
  const resolvedComplete = completeButtonText ?? t('complete');
  const resolvedCancel   = cancelButtonText   ?? t('cancel');
  const resolvedExit     = exitFlowTooltip    ?? t('exitTooltip');
  const resolvedDestructiveCancel = destructiveCancelButtonText ?? resolvedCancel;

  const isFirstStep = currentStep === 1;

  if (layout === "actions") {
    // Cancel on the left on every step (icon-only on a phone so three buttons fit in one row).
    // Back only when there is somewhere to go: from step 2, or on step 1 when the flow has a
    // previous screen (canGoBack is true there only with onExitFlow). Next / Finish on the right.
    const cancel = onCancel ?? onDestructiveCancel;
    const cancelLabel = cancelButtonText ?? destructiveCancelButtonText ?? t('cancel');
    const showBack = !isFirstStep || canGoBack;
    const showHint = !canGoNext && !isSubmitting && !hideRequiredHint && !isMobile;

    return (
      <StepFlowContext.Provider value={{ goBack: onBack, goNext: isLastStep ? onComplete : onNext }}>
        <DialogFooter layout="actions" className={className}>
          {cancel && (
            <ActionButton
              action="cancel"
              label={cancelLabel}
              onClick={cancel}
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
              label={resolvedBack}
              onClick={onBack}
              disabled={!canGoBack || isSubmitting}
              {...backButtonProps}
            />
          )}
          {isLastStep ? (
            <ActionButton
              action="finish"
              label={isSubmitting ? t('processing') : resolvedComplete}
              onClick={onComplete}
              disabled={!canGoNext || isSubmitting}
              isLoading={isSubmitting}
              tooltip={!canGoNext ? t('fillRequired') : undefined}
              {...nextButtonProps}
            />
          ) : (
            <ActionButton
              action="next"
              label={resolvedNext}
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

  const showBackButton = showBackOnFirstStep || !isFirstStep;
  const showCancelButton = !!onCancel && !isFirstStep;
  const showLeftGroup = showBackButton || showCancelButton;

  return (
    <div className={cn("step-navigation pb-2", className)}>
      {/* Left group: Back + Cancel */}
      {showLeftGroup ? (
        <div className="flex gap-2">
          {showBackButton && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  onClick={onBack}
                  disabled={!canGoBack || isSubmitting}
                  {...backButtonProps}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  {resolvedBack}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {isFirstStep ? resolvedExit : t('backTooltip')}
              </TooltipContent>
            </Tooltip>
          )}
          {showCancelButton && (
            <CancelButton
              onClick={onCancel}
              disabled={isSubmitting}
              label={resolvedCancel}
            />
          )}
        </div>
      ) : (
        <div />
      )}

      {/* Right group: required-fields hint + destructive Cancel + Next/Complete */}
      <div className="flex items-center gap-2">
        {!canGoNext && !isSubmitting && !hideRequiredHint && (
          <span className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground">
            <span className="text-destructive font-bold leading-none">*</span>
            {t('fillRequired')}
          </span>
        )}
        {onDestructiveCancel && (
          <CancelButton
            onClick={onDestructiveCancel}
            disabled={isSubmitting}
            label={resolvedDestructiveCancel}
          />
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="default"
              onClick={isLastStep ? onComplete : onNext}
              disabled={!canGoNext || isSubmitting}
              {...nextButtonProps}
            >
              {isSubmitting ? (
                <>
                  <Spinner size="sm" className="mr-2" />
                  {t('processing')}
                </>
              ) : isLastStep ? (
                <>
                  {resolvedComplete}
                  <Check className="ml-2 h-4 w-4" />
                </>
              ) : (
                <>
                  {resolvedNext}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {!canGoNext
              ? t('fillRequired')
              : isLastStep
                ? t('finish')
                : t('nextTooltip')}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
