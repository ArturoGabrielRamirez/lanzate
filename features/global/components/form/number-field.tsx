"use client";

import { Minus, Plus } from "lucide-react";
import {
  Button,
  Group,
  Input,
  Label,
  NumberField as AriaNumberField,
} from "react-aria-components";
import { Controller, useForm, useFormContext } from "react-hook-form";

import { NumberFieldProps } from "@/features/global/types/form";
import {
  Field,
  FieldDescription,
  FieldError,
} from "@/features/shadcn/components/ui/field";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Global reusable NumberField component
 *
 * A numeric stepper input built on React Aria's NumberField for full accessibility
 * (spin-button role, keyboard navigation, screen reader support). Integrates with
 * React Hook Form and stores values as `number | null` (empty → null).
 *
 * Features:
 * - +/− stepper buttons with keyboard Up/Down arrow support
 * - Integrates with React Hook Form via Controller
 * - Stores value as number | null
 * - `allowDecimals={false}` uses React Aria's formatter to block decimal input natively
 * - Prefix/suffix text addons
 * - Full ARIA semantics (spin-button, label association, invalid state)
 *
 * @example
 * ```tsx
 * // Decimal with currency prefix
 * <NumberField name="price" label="Precio" prefix="$" min={0} step={0.01} isRequired />
 *
 * // Integer (stock)
 * <NumberField name="stock" label="Stock" allowDecimals={false} min={0} />
 * ```
 */
export function NumberField({
  name,
  label,
  placeholder,
  prefix,
  suffix,
  description,
  isRequired = false,
  disabled = false,
  readOnly = false,
  hideLabel = false,
  className,
  autoFocus,
  min,
  max,
  step = 1,
  allowDecimals = true,
  onChange,
}: NumberFieldProps) {
  const context = useFormContext();
  const control = context?.control || undefined;
  const backupControl = useForm().control;

  return (
    <Controller
      name={name}
      control={control || backupControl}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <AriaNumberField
            value={field.value ?? undefined}
            onChange={(val) => {
              const normalized = isNaN(val) ? null : val;
              field.onChange(normalized);
              onChange?.(normalized);
            }}
            onBlur={field.onBlur}
            minValue={min}
            maxValue={max}
            step={step}
            isDisabled={disabled}
            isReadOnly={readOnly}
            isInvalid={fieldState.invalid}
            formatOptions={
              allowDecimals ? undefined : { maximumFractionDigits: 0 }
            }
            className="w-full"
          >
            {!hideLabel && (
              <Label className="mb-2 block text-sm font-medium text-foreground">
                {label}
                {isRequired && (
                  <span className="ml-0.5 text-red-500">*</span>
                )}
              </Label>
            )}
            <Group
              className={cn(
                "relative inline-flex h-9 w-full items-center overflow-hidden whitespace-nowrap rounded-lg border border-input text-sm shadow-sm shadow-black/5 transition-shadow",
                "data-[focus-within]:border-ring data-[focus-within]:outline-none data-[focus-within]:ring-[3px] data-[focus-within]:ring-ring/20",
                "data-[disabled]:opacity-50",
                fieldState.invalid &&
                  "border-destructive data-[focus-within]:ring-destructive/20",
                className
              )}
            >
              <Button
                slot="decrement"
                className="-ms-px flex aspect-square h-[inherit] items-center justify-center rounded-s-lg border border-input bg-background text-muted-foreground/80 transition-shadow hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Minus size={16} strokeWidth={2} aria-hidden="true" />
              </Button>
              {prefix && (
                <span className="flex select-none items-center pl-2 text-sm text-muted-foreground [&>svg]:size-4">
                  {prefix}
                </span>
              )}
              <Input
                ref={field.ref}
                placeholder={placeholder}
                autoFocus={autoFocus}
                className={cn(
                  "w-full grow bg-background px-3 py-2 tabular-nums text-foreground focus:outline-none",
                  prefix ? "text-left" : "text-center"
                )}
              />
              {suffix && (
                <span className="flex select-none items-center pr-2 text-sm text-muted-foreground [&>svg]:size-4">
                  {suffix}
                </span>
              )}
              <Button
                slot="increment"
                className="-me-px flex aspect-square h-[inherit] items-center justify-center rounded-e-lg border border-input bg-background text-muted-foreground/80 transition-shadow hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
              </Button>
            </Group>
          </AriaNumberField>
          {description && <FieldDescription>{description}</FieldDescription>}
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}
