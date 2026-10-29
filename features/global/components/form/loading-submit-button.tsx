"use client";

import { useTranslations } from "next-intl";
import { useFormContext } from "react-hook-form";

import { Button } from "@/features/global/components/button/button";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { type LoadingSubmitButtonProps } from "@/features/global/types/form";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Loading Submit Button Component
 *
 * A submit button that integrates with React Hook Form to display loading states
 * during form submission. Shows a loading spinner and "Cargando..." text when submitting.
 *
 * Features:
 * - Automatic loading state from React Hook Form context
 * - Disabled state during submission
 * - Loading spinner animation
 * - Customizable text and styling
 * - Optional `variant` override (defaults to "default"; use "destructive" for cancel flows)
 *
 * @example
 * ```tsx
 * <LoadingSubmitButton
 *   text="Sign Up"
 *   className="w-full"
 * />
 * ```
 */
export function LoadingSubmitButton({
  text = "Submit",
  disabled = false,
  className,
  variant,
}: LoadingSubmitButtonProps) {
  const t = useTranslations('global.form');
  const { formState: { isSubmitting , errors } } = useFormContext();

  const hasErrors = Object.keys(errors).length > 0;

  const resolvedVariant = hasErrors ? "secondary" : (variant ?? "default");

  return (
    <Button
      type="submit"
      variant={resolvedVariant}
      disabled={hasErrors || isSubmitting || disabled}
      className={cn(
        className
      )}
      size="lg"
    >
      {isSubmitting && <Spinner size="sm" />}
      {isSubmitting ? t('loading') : text}
    </Button>
  );
}
