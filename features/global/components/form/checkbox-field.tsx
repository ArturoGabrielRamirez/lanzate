"use client";

import { useTranslations } from "next-intl";
import { Controller, useFormContext } from "react-hook-form";

import type { CheckboxFieldProps } from "@/features/global/types/form";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { Checkbox } from "@/features/shadcn/components/ui/checkbox";
import { FieldError } from "@/features/shadcn/components/ui/field";
import { Label } from "@/features/shadcn/components/ui/label";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Global checkbox bound to React Hook Form (requires a FormProvider/Form ancestor).
 * The whole row is clickable via the label.
 */
export function CheckboxField({ name, label, disabled, className }: CheckboxFieldProps) {
  const { control } = useFormContext();
  const t = useTranslations();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <div className={cn("flex flex-col gap-1", className)}>
        <div className="flex items-center gap-2">
          <Checkbox
            id={name}
            checked={Boolean(field.value)}
            onCheckedChange={(checked) => field.onChange(checked === true)}
            onBlur={field.onBlur}
            ref={field.ref}
            disabled={disabled}
          />
          <Label htmlFor={name} className="cursor-pointer text-sm font-normal">
            {label}
          </Label>
        </div>
        {fieldState.error && (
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
        )}
        </div>
      )}
    />
  );
}
