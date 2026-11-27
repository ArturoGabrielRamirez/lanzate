"use client";

import { useId } from "react";
import { Controller, useFormContext } from "react-hook-form";

import { Switch } from "@/features/global/components/switch/switch";
import { Text } from "@/features/global/components/typography/text/text";
import type { SwitchFieldProps } from "@/features/global/types/form";
import { Label } from "@/features/shadcn/components/ui/label";

/**
 * Global switch with its label. Two modes:
 * - **React Hook Form** (default): pass `name` inside a `Form`/`FormProvider`.
 * - **Controlled**: pass `checked` + `onCheckedChange` (or omit `name`). No form needed.
 *
 * The label is always required: it is the switch's accessible name. With `hideLabel` only the
 * switch is drawn (a settings row that already shows the text next to it). The switch is industrial
 * (square) unless `variant="rounded"` asks for the pill.
 */
export function SwitchField(props: SwitchFieldProps) {
  const { name, checked, onCheckedChange, label, hideLabel, description, disabled, variant } = props;
  const context = useFormContext();
  const generatedId = useId();

  const renderUI = (id: string, isChecked: boolean, onChange: (value: boolean) => void) => {
    if (hideLabel && !description) {
      return <Switch id={id} aria-label={label} checked={isChecked} onCheckedChange={onChange} disabled={disabled} variant={variant} />;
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
            <Text size="caption">{description}</Text>
          )}
        </div>
        <Switch
          id={id}
          aria-label={hideLabel ? label : undefined}
          checked={isChecked}
          onCheckedChange={onChange}
          disabled={disabled}
          variant={variant}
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
