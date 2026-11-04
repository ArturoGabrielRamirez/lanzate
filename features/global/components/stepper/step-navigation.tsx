"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import { Spinner } from "@/features/global/components/spinner/spinner";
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
}: StepNavigationProps) {
  const t = useTranslations('global.stepNavigation');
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
