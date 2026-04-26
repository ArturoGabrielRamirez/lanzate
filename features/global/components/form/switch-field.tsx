"use client";

import { Controller, useFormContext } from "react-hook-form";

import type { SwitchFieldProps } from "@/features/global/types/form";
import { Label } from "@/features/shadcn/components/ui/label";
import { Switch } from "@/features/shadcn/components/ui/switch";

export function SwitchField({
  name,
  label,
  description,
  disabled,
}: SwitchFieldProps) {
  const { control } = useFormContext();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            {label && (
              <Label htmlFor={name} className="text-sm font-medium">
                {label}
              </Label>
            )}
            {description && (
              <p className="text-xs text-muted-foreground">{description}</p>
            )}
          </div>
          <Switch
            id={name}
            checked={field.value}
            onCheckedChange={field.onChange}
            disabled={disabled}
          />
        </div>
      )}
    />
  );
}
