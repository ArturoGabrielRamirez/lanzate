"use client";

import { useId } from "react";
import { Controller, useFormContext } from "react-hook-form";

import type { SwitchFieldProps } from "@/features/global/types/form";
import { Label } from "@/features/shadcn/components/ui/label";
import { Switch } from "@/features/shadcn/components/ui/switch";

/**
 * Global switch with its label. Two modes:
 * - **React Hook Form** (default): pass `name` inside a `Form`/`FormProvider`.
 * - **Controlled**: pass `checked` + `onCheckedChange` (or omit `name`). No form needed.
 *
 * The label is always required: it is the switch's accessible name. With `hideLabel` only the
 * switch is drawn (a settings row that already shows the text next to it).
 */
export function SwitchField(props: SwitchFieldProps) {
  const { name, checked, onCheckedChange, label, hideLabel, description, disabled } = props;
  const context = useFormContext();
  const generatedId = useId();

  const renderUI = (id: string, isChecked: boolean, onChange: (value: boolean) => void) => {
    if (hideLabel && !description) {
      return <Switch id={id} aria-label={label} checked={isChecked} onCheckedChange={onChange} disabled={disabled} />;
    }

    return (
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          {!hideLabel && (
            <Label htmlFor={id} className="text-sm font-medium">
              {label}
            </Label>
          )}
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
        <Switch
          id={id}
          aria-label={hideLabel ? label : undefined}
          checked={isChecked}
          onCheckedChange={onChange}
          disabled={disabled}
        />
      </div>
    );
  };

  if (checked !== undefined || name === undefined) {
    return renderUI(generatedId, Boolean(checked), (value) => onCheckedChange?.(value));
  }

  return (
    <Controller
      control={context.control}
      name={name}
      render={({ field }) =>
        renderUI(name, Boolean(field.value), (value) => {
          field.onChange(value);
          onCheckedChange?.(value);
        })
      }
    />
  );
}
