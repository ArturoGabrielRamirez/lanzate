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
        "min-w-0 bg-transparent",
        !isActive && "px-0.5 md:px-2",
        isClickable && "cursor-pointer",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      {/* The element global Item renders into (asChild): the look is Item's, this only carries the click and disabled */}
      <button
        type="button"
        onClick={() => !disabled && onStepClick?.(step)}
        disabled={disabled}
      >
        <div
          className={cn(
            "flex items-center justify-center rounded-full transition-all shrink-0",
            isActive && "w-8 h-8 md:w-10 md:h-10 bg-primary text-primary-foreground",
            isComplete && "w-3 h-3 md:w-10 md:h-10 bg-primary md:bg-success md:text-success-foreground",
            !isActive && !isComplete && "w-3 h-3 md:w-10 md:h-10 bg-primary md:bg-muted",
          )}
        >
          <Icon
            className={cn(
              isActive && "w-4 h-4 md:w-5 md:h-5",
              !isActive && "hidden md:block md:w-5 md:h-5",
            )}
          />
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
