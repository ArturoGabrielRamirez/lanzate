"use client";

import { Item } from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import type { GenericStepIndicatorProps } from "@/features/global/multi-step-form/types";
import { cn } from "@/features/shadcn/utils/cn";


/**
 * Generic step indicator component for multi-step forms
 *
 * Replaces custom implementations with a configurable version that eliminates
 * ~60 lines of duplicated code per form.
 *
 * **Features:**
 * - Configurable step labels and icons
 * - Visual states: active, complete, inactive
 * - Responsive design (icons only on mobile, labels on desktop)
 * - Optional click navigation
 * - Disabled state support
 *
 * @example
 * ```tsx
 * <GenericStepIndicator
 *   step={1}
 *   currentStep={2}
 *   onStepClick={(step) => goToStep(step)}
 *   stepConfigs={STORE_STEP_CONFIGS}
 *   stepIcons={STORE_STEP_ICONS}
 * />
 * ```
 */
export function GenericStepIndicator({
  step,
  currentStep,
  onStepClick,
  disabled = false,
  stepConfigs,
  stepIcons,
}: GenericStepIndicatorProps) {
  const isActive = step === currentStep;
  const isComplete = step < currentStep;
  const isClickable = !disabled && onStepClick;

  const config = stepConfigs[step - 1];
  const Icon = stepIcons[step - 1];

  if (!config || !Icon) return null;

  return (
    <Item
      asChild
      layout="vertical"
      size="sm"
      variant="ghost"
      hover={isClickable ? "muted" : "none"}
      padding="sm"
      rounded="md"
      className={cn(
        "min-w-0",
        isClickable && "cursor-pointer",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <button
        type="button"
        onClick={() => !disabled && onStepClick?.(step)}
        disabled={disabled}
      >
        <div
          className={cn(
            "flex items-center justify-center w-8 h-8 md:w-10 md:h-10 rounded-full transition-all shrink-0",
            isActive && "bg-primary text-primary-foreground",
            isComplete && "bg-success text-success-foreground",
            !isActive && !isComplete && "bg-muted",
          )}
        >
          <Icon className="w-4 h-4 md:w-5 md:h-5" />
        </div>
        <Text
          size="2xs"
          weight="medium"
          align="center"
          className={cn(
            "hidden sm:block truncate max-w-[60px] md:max-w-none",
            isActive && "text-primary",
            isComplete && "text-success",
            !isActive && !isComplete && "text-muted-foreground",
          )}
        >
          {config.label}
        </Text>
      </button>
    </Item>
  );
}
