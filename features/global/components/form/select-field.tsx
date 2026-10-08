"use client";

import { useTranslations } from "next-intl";
import { useFormContext, Controller, useForm } from "react-hook-form";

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
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Global reusable SelectField component
 * 
 * Integrates shadcn/ui Select with React Hook Form.
 */
export function SelectField({
  name,
  label,
  placeholder,
  options,
  description,
  isRequired = false,
  disabled = false,
  hideLabel = false,
  className,
  onChange,
}: SelectFieldProps) {
  const t = useTranslations();
  const context = useFormContext();
  const control = context?.control || undefined;
  const backupControl = useForm().control;

  return (
    <Controller
      name={name}
      control={control || backupControl}
      render={({ field, fieldState }) => {
        return (
          <Field data-invalid={fieldState.invalid} className={className}>
            {!hideLabel && (
              <FieldLabel htmlFor={field.name}>
                {label}
                {isRequired && <span className="text-red-500 ml-1">*</span>}
              </FieldLabel>
            )}
            <Select
              onValueChange={(val) => {
                field.onChange(val);
                if (onChange) onChange(val);
              }}
              value={field.value}
              disabled={disabled}
            >
              <SelectTrigger
                id={field.name}
                className={cn(
                  "bg-background",
                  fieldState.invalid && "border-destructive"
                )}
              >
                <SelectValue placeholder={placeholder ?? t('global.form.selectPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {description && <FieldDescription>{description}</FieldDescription>}
            {fieldState.invalid && (
              <FieldError
                errors={[
                  fieldState.error
                    ? {
                        ...fieldState.error,
                        message: translateMessageKey(
                          fieldState.error.message,
                          t,
                          fieldState.error.message || t('global.errors.validationFailed')
                        ),
                      }
                    : undefined,
                ]}
              />
            )}
          </Field>
        );
      }}
    />
  );
}
