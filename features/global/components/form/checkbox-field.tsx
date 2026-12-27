"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { Controller, useFormContext } from "react-hook-form";

import type { CheckboxFieldProps } from "@/features/global/types/form";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { Checkbox } from "@/features/shadcn/components/ui/checkbox";
import { FieldError } from "@/features/shadcn/components/ui/field";
import { Label } from "@/features/shadcn/components/ui/label";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Global checkbox. Two modes:
 * - **React Hook Form** (default): pass `name` inside a `Form`/`FormProvider`.
 * - **Controlled**: pass `checked` + `onCheckedChange` (or omit `name`). No form needed.
 *
 * The whole row is clickable via the label. With `hideLabel` only the checkbox is drawn and the
 * label stays as its accessible name.
 */
export function CheckboxField({
  name,
  label,
  checked,
  onCheckedChange,
  hideLabel,
  children,
  disabled,
  className,
}: CheckboxFieldProps) {
  const context = useFormContext();
  const t = useTranslations();
  const generatedId = useId();

  const renderRow = (
    id: string,
    isChecked: boolean | "indeterminate",
    onChange: (value: boolean) => void,
    extra?: { onBlur?: () => void; ref?: React.Ref<HTMLButtonElement>; error?: React.ReactNode },
  ) => (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-center gap-2">
        <Checkbox
          id={id}
          aria-label={hideLabel ? label : undefined}
          checked={isChecked}
          onCheckedChange={(value) => onChange(value === true)}
          onBlur={extra?.onBlur}
          ref={extra?.ref}
          disabled={disabled}
        />
        {!hideLabel && (
          <Label
            htmlFor={id}
            className={cn("cursor-pointer text-sm font-normal", children && "min-w-0 flex-1 items-center gap-2")}
          >
            {children ?? label}
          </Label>
        )}
      </div>
      {extra?.error}
    </div>
  );

  if (checked !== undefined || name === undefined) {
    return renderRow(generatedId, checked === "indeterminate" ? checked : Boolean(checked), (value) => onCheckedChange?.(value));
  }

  return (
    <Controller
      control={context.control}
      name={name}
      render={({ field, fieldState }) =>
        renderRow(
          name,
          Boolean(field.value),
          (value) => {
            field.onChange(value);
            onCheckedChange?.(value);
          },
          {
            onBlur: field.onBlur,
            ref: field.ref,
            error: fieldState.error && (
              <FieldError
                errors={[
                  {
                    ...fieldState.error,
                    message: translateMessageKey(
                      fieldState.error.message,
                      t,
                      t("global.errors.validationFailed"),
                    ),
                  },
                ]}
              />
            ),
          },
        )
      }
    />
  );
}
