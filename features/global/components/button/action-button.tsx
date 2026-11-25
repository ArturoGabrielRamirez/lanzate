"use client";

import { useTranslations } from "next-intl";
import { useContext } from "react";
import { useFormContext } from "react-hook-form";

import { Button } from "@/features/global/components/button/button";
import { ACTION_PRESETS } from "@/features/global/constants/action-presets";
import { StepFlowContext } from "@/features/global/contexts/step-flow-context";
import { useDialogContext } from "@/features/global/hooks/use-dialog-context";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import type { ActionButtonProps } from "@/features/global/types/action-button.types";

/**
 * The button of an action (cancel, back, next, save, create, delete, done...). Icon, variant and
 * default text come from ACTION_PRESETS, so the same action looks the same everywhere.
 *
 * With no onClick it does the obvious thing for where it is:
 * - cancel / close / done inside a global Dialog close it;
 * - back / next inside a step flow (StepFlowContext) move it;
 * - save / create / confirm / finish are type="submit" and show the react-hook-form loading state.
 * An icon-only button carries data-icon-only, so the dialog footer does not stretch it.
 * An onClick always wins (and then nothing is automatic). Every other button is type="button",
 * so it never sends a form by accident (a <button> with no type submits its form).
 */
export function ActionButton({
  action,
  label,
  children,
  iconOnly = false,
  iconOnlyOnMobile = false,
  variant,
  size,
  tooltip,
  type,
  onClick,
  isLoading,
  endIcon,
  "aria-label": ariaLabel,
  ...rest
}: ActionButtonProps) {
  const t = useTranslations("global.actions");
  const preset = ACTION_PRESETS[action];
  const dialog = useDialogContext();
  const stepFlow = useContext(StepFlowContext);
  const isMobile = useIsMobile();
  const showIconOnly = iconOnly || (iconOnlyOnMobile && isMobile);
  // Null outside a react-hook-form FormProvider
  const form = useFormContext() as ReturnType<typeof useFormContext> | null;

  const defaultLabel = t(preset.labelKey);
  const resolvedLabel = label ?? children ?? defaultLabel;
  const accessibleLabel = typeof resolvedLabel === "string" ? resolvedLabel : defaultLabel;

  const automaticClick = (() => {
    if (onClick) return undefined;
    if (preset.closesDialog && dialog.inDialog) return dialog.close;
    if (preset.step === "back") return stepFlow?.goBack;
    if (preset.step === "next") return stepFlow?.goNext;
    return undefined;
  })();

  const resolvedType = type ?? (preset.submits && !onClick ? "submit" : "button");
  const resolvedLoading =
    isLoading ?? (resolvedType === "submit" && form ? form.formState.isSubmitting : undefined);

  const Icon = preset.icon;
  const icon = <Icon className="size-4" />;
  const shared = {
    variant: variant ?? preset.variant,
    type: resolvedType,
    onClick: onClick ?? automaticClick,
    isLoading: resolvedLoading,
    ...rest,
  } as const;

  if (showIconOnly) {
    return (
      <Button
        {...shared}
        data-icon-only=""
        // iconOnlyOnMobile sits in a row of normal buttons (h-8): same height. iconOnly stays small.
        size={size ?? (iconOnly ? "icon-sm" : "icon")}
        aria-label={ariaLabel ?? accessibleLabel}
        tooltip={tooltip ?? accessibleLabel}
      >
        {icon}
      </Button>
    );
  }

  return (
    <Button
      {...shared}
      size={size}
      startIcon={preset.iconPosition === "start" ? icon : undefined}
      // An end icon of its own (a keyboard shortcut hint like "Esc") goes after the text when the
      // action's icon is at the start
      endIcon={preset.iconPosition === "end" ? icon : endIcon}
      tooltip={tooltip}
      aria-label={ariaLabel}
    >
      {resolvedLabel}
    </Button>
  );
}
