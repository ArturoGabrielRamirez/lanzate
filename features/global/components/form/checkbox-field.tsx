"use client";

import { Controller, useFormContext } from "react-hook-form";

import type { CheckboxFieldProps } from "@/features/global/types/form";
import { Checkbox } from "@/features/shadcn/components/ui/checkbox";
import { Label } from "@/features/shadcn/components/ui/label";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Global checkbox bound to React Hook Form (requires a FormProvider/Form ancestor).
 * The whole row is clickable via the label.
 */
export function CheckboxField({ name, label, disabled, className }: CheckboxFieldProps) {
  const { control } = useFormContext();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className={cn("flex items-center gap-2", className)}>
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
      )}
    />
  );
}
