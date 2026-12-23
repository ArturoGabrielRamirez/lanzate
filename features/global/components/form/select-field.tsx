"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { useFormContext, Controller, useForm } from "react-hook-form";

import { RequiredMark } from "@/features/global/components/form/required-mark";
import { FIELD_HEIGHT_CLASSNAME, FIELD_MENU_ITEM_RADIUS_CLASSNAME, FIELD_RADIUS_CLASSNAME, FIELD_SURFACE_CLASSNAME } from "@/features/global/constants/form-field.constants";
import type { SelectFieldProps } from "@/features/global/types/form";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/features/shadcn/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Global reusable SelectField component
 *
 * Integrates shadcn/ui Select with React Hook Form.
 *
 * Supports two modes:
 * - **RHF mode** (default): pass `name` and use inside a `FormProvider`.
 * - **Controlled mode**: pass `value` + `onChange` (or omit `name`).
 *   The RHF Controller is skipped; an error comes only from `errorMessage`.
 */
export function SelectField({
  name,
  label,
  value,
  placeholder,
  options,
  description,
  isRequired = false,
  disabled = false,
  hideLabel = false,
  className,
  variant = "default",
  errorMessage,
  isLoading = false,
  onChange,
}: SelectFieldProps) {
  const t = useTranslations();
  const context = useFormContext();
  const control = context?.control || undefined;
  const backupControl = useForm().control;
  const controlledId = useId();

  const isControlledMode = value !== undefined || name === undefined;

  const renderUI = (
    fieldId: string,
    currentValue: string | undefined,
    onValueChange: (val: string) => void,
    isInvalid: boolean,
    error?: { message?: string },
  ) => (
    <Field data-invalid={isInvalid} className={className}>
      {!hideLabel && (
        <FieldLabel htmlFor={fieldId}>
          {label}
          {isRequired && <RequiredMark />}
        </FieldLabel>
      )}
      {isLoading ? (
        <Skeleton className={cn("w-full", FIELD_RADIUS_CLASSNAME, FIELD_HEIGHT_CLASSNAME)} />
      ) : (
      <Select
        onValueChange={onValueChange}
        value={currentValue}
        disabled={disabled}
      >
        <SelectTrigger
          id={fieldId}
          aria-label={hideLabel ? label : undefined}
          className={cn(
            "bg-background",
            variant === "surface" && FIELD_SURFACE_CLASSNAME,
            FIELD_RADIUS_CLASSNAME,
            FIELD_HEIGHT_CLASSNAME,
            isInvalid && "border-destructive",
          )}
        >
          <SelectValue placeholder={placeholder ?? t('global.form.selectPlaceholder')} />
        </SelectTrigger>
        <SelectContent className={FIELD_RADIUS_CLASSNAME}>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} disabled={option.disabled} className={FIELD_MENU_ITEM_RADIUS_CLASSNAME}>
              {option.label}
              {option.description && (
                <span className="ml-2 text-xs text-muted-foreground">({option.description})</span>
              )}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      )}
      {description && <FieldDescription>{description}</FieldDescription>}
      {isInvalid && (
        <FieldError
          errors={[
            error
              ? {
                  ...error,
                  message: translateMessageKey(
                    error.message,
                    t,
                    error.message || t('global.errors.validationFailed')
                  ),
                }
              : undefined,
          ]}
        />
      )}
    </Field>
  );

  if (isControlledMode) {
    return renderUI(controlledId, value, (val) => onChange?.(val), Boolean(errorMessage), errorMessage ? { message: errorMessage } : undefined);
  }

  return (
    <Controller
      name={name!}
      control={control || backupControl}
      render={({ field, fieldState }) =>
        renderUI(
          field.name,
          field.value,
          (val) => {
            field.onChange(val);
            if (onChange) onChange(val);
          },
          fieldState.invalid,
          fieldState.error,
        )
      }
    />
  );
}
